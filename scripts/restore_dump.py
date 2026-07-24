"""
Restore a PostgreSQL custom-format dump (pg_dump -Fc) into the current DATABASE_URL.
Reads pgdumplib-cached tempfiles directly (bypasses table_data() strip/break bug).
"""
import os, sys, io, gzip, pathlib, re
import pgdumplib
import psycopg2

DATABASE_URL = os.environ["DATABASE_URL"]
DUMP_PATH = sys.argv[1] if len(sys.argv) > 1 else "attached_assets/dump-mts_prod_db-202607092313_1783613628099.sql"

print(f"Loading dump: {DUMP_PATH}")
dump = pgdumplib.load(DUMP_PATH)
print(f"  Server: {dump.server_version}, Entries: {len(dump.entries)}")

tmp = pathlib.Path(dump._temp_dir.name)

# Map dump_id -> TABLE DATA entry
data_entries = [e for e in dump.entries if e.desc == 'TABLE DATA']
id_to_entry = {e.dump_id: e for e in data_entries}
print(f"  TABLE DATA entries: {len(data_entries)}")

# ── classify DDL entries ──────────────────────────────────────────────────────

SKIP_DESCS = {"ENCODING", "STDSTRINGS", "SEARCHPATH", "DATABASE", "ACL", "COMMENT", "TABLE DATA"}

ddl_pre  = []
ddl_post = []

for entry in dump.entries:
    if entry.desc in SKIP_DESCS:
        continue
    if entry.desc == "SCHEMA" and entry.tag == "drizzle":
        ddl_pre.append("CREATE SCHEMA IF NOT EXISTS drizzle;\n")
        continue
    if entry.desc == "EXTENSION":
        ddl_pre.append(f"CREATE EXTENSION IF NOT EXISTS {entry.tag};\n")
        continue
    defn = (entry.defn or "").strip()
    if not defn:
        continue
    stmt = defn + ("" if defn.endswith(";") else ";") + "\n"
    if entry.section in ("Pre-Data", "None"):
        ddl_pre.append(stmt)
    else:
        ddl_post.append(stmt)

print(f"  DDL pre-data: {len(ddl_pre)}, post-data: {len(ddl_post)}")

# ── connect ───────────────────────────────────────────────────────────────────

conn = psycopg2.connect(DATABASE_URL)
conn.autocommit = False
cur = conn.cursor()

def run_sql(sql, label="", conn=conn, cur=cur):
    try:
        cur.execute(sql)
    except Exception as e:
        print(f"  [WARN] {label}: {str(e)[:100]}")
        conn.rollback()

# ── step 1: drop all existing tables ──────────────────────────────────────────

print("\n[1] Dropping existing public+drizzle tables …")
cur.execute("""
    SELECT tablename, schemaname FROM pg_tables
    WHERE schemaname IN ('public','drizzle')
    ORDER BY schemaname, tablename
""")
existing = cur.fetchall()
if existing:
    cur.execute("SET session_replication_role = 'replica'")
    for tbl, sch in existing:
        run_sql(f'DROP TABLE IF EXISTS "{sch}"."{tbl}" CASCADE', f"drop {sch}.{tbl}")
    cur.execute("SET session_replication_role = 'origin'")
conn.commit()
print(f"  Dropped {len(existing)} tables.")

# ── step 2: pre-data DDL ──────────────────────────────────────────────────────

print("\n[2] Applying pre-data DDL …")
errors = 0
for stmt in ddl_pre:
    try:
        cur.execute(stmt)
    except Exception as e:
        conn.rollback()
        errors += 1
        if errors <= 5:
            print(f"  [WARN] {str(e)[:100]}")
conn.commit()
print(f"  Done (errors: {errors})")

# ── step 3: table data via COPY FROM STDIN ────────────────────────────────────

print("\n[3] Loading table data …")
loaded = skipped = empty = 0

cur.execute("SET session_replication_role = 'replica'")
conn.commit()

for did, entry in sorted(id_to_entry.items()):
    tf = tmp / f"{did}.gz"
    if not tf.exists():
        skipped += 1
        continue

    ns  = entry.namespace or "public"
    tag = entry.tag
    fqn = f'"{ns}"."{tag}"'

    # Check if there is any real data (file > 5 bytes = more than just "\\.\n")
    file_size = tf.stat().st_size
    if file_size <= 5:
        empty += 1
        continue

    # Extract column list from copy_stmt  e.g. "COPY ns.tbl (col1, col2, ...) FROM stdin;"
    col_match = re.search(r'\(([^)]+)\)', entry.copy_stmt or "")
    col_clause = f"({col_match.group(1)})" if col_match else ""

    # Stream the gzip file directly as COPY stdin
    try:
        conn.autocommit = False
        with gzip.open(tf, 'rb') as fh:
            cur.copy_expert(f"COPY {fqn} {col_clause} FROM STDIN", fh)
        conn.commit()
        loaded += 1
        if loaded % 10 == 0:
            print(f"  … {loaded} tables loaded")
    except Exception as e:
        conn.rollback()
        print(f"  [WARN] COPY {fqn}: {str(e)[:120]}")
        skipped += 1

cur.execute("SET session_replication_role = 'origin'")
conn.commit()
print(f"  Loaded: {loaded}, Empty: {empty}, Skipped: {skipped}")

# ── step 4: post-data DDL (indexes, constraints, FK) ─────────────────────────

print("\n[4] Applying post-data DDL (indexes, constraints) …")
errors = 0
for stmt in ddl_post:
    try:
        cur.execute(stmt)
        conn.commit()
    except Exception as e:
        conn.rollback()
        errors += 1
        if errors <= 5:
            print(f"  [WARN] {str(e)[:100]}")
print(f"  Done (errors: {errors})")

# ── step 5: reset sequences ───────────────────────────────────────────────────

print("\n[5] Resetting sequences …")
cur.execute("""
    SELECT s.sequence_schema, s.sequence_name,
           n.nspname AS tbl_schema, t.relname AS tbl_name, a.attname AS col_name
    FROM information_schema.sequences s
    JOIN pg_class sc ON sc.relname = s.sequence_name
    JOIN pg_namespace ns ON ns.oid = sc.relnamespace AND ns.nspname = s.sequence_schema
    JOIN pg_depend d ON d.objid = sc.oid AND d.classid = 'pg_class'::regclass
    JOIN pg_class t ON t.oid = d.refobjid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = d.refobjsubid
    WHERE s.sequence_schema IN ('public','drizzle') AND sc.relkind = 'S'
""")
seqs = cur.fetchall()
reset_count = 0
for seq_sch, seq, tbl_sch, tbl, col in seqs:
    try:
        cur.execute(f"""
            SELECT setval('{seq_sch}."{seq}"',
                COALESCE((SELECT MAX("{col}") FROM "{tbl_sch}"."{tbl}"), 1))
        """)
        conn.commit()
        reset_count += 1
    except Exception:
        conn.rollback()
print(f"  Reset {reset_count} sequences.")

conn.close()
print("\n✓ Restore complete.")
