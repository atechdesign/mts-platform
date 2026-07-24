#!/usr/bin/env bash
#
# recover-db.sh — กู้คืนการเชื่อมต่อฐานข้อมูลให้ระบบ MTS กลับมาใช้งานได้
# ---------------------------------------------------------------------------
# ทำงานแบบ "ปลอดภัย" — จะไม่ลบ/ไม่ทับข้อมูลเดิม:
#   1. ตรวจรายชื่อ database ทั้งหมดบน Postgres
#   2. หา database ที่เป็นของ MTS อยู่แล้ว (มีตาราง system_users)
#        - ถ้าเจอ  → ชี้ .env ไปที่ตัวนั้น (ข้อมูลเดิมกลับมา ไม่สร้างใหม่)
#        - ถ้าไม่เจอ → สร้าง mts_prod_db ใหม่ + push schema (drizzle)
#   3. seed บัญชีล็อกอิน (upsert admin@mts.com / gov@mof.gov.la = demo123)
#      เพื่อรับประกันว่าเข้าระบบได้ — เป็นการ upsert จึงไม่กระทบข้อมูลอื่น
#
# วิธีรัน (จากโฟลเดอร์ mts-api-v3):
#   bash scripts/recover-db.sh
#
set -uo pipefail

HOST="127.0.0.1"
PORT="5432"
DBUSER="atechdesign"
DBPASS="1234"
ENV_FILE=".env"

export PGPASSWORD="$DBPASS"
ADMIN_URL="postgresql://$DBUSER:$DBPASS@$HOST:$PORT/postgres"

command -v psql >/dev/null 2>&1 || {
  echo "❌ ไม่พบคำสั่ง psql — ติดตั้ง PostgreSQL client ก่อน (เช่น: brew install libpq)"
  exit 1
}

echo "==> ตรวจการเชื่อมต่อ Postgres ที่ $HOST:$PORT (user=$DBUSER)"
if ! psql "$ADMIN_URL" -tAc "SELECT 1" >/dev/null 2>&1; then
  echo "❌ ต่อ Postgres ไม่ได้. ตรวจว่า:"
  echo "   - Postgres เปิดอยู่ที่ $HOST:$PORT (brew services list / docker ps)"
  echo "   - user/รหัสตรง: $DBUSER / $DBPASS"
  exit 1
fi

echo "==> database ที่มีอยู่ตอนนี้:"
psql "$ADMIN_URL" -tAc \
  "SELECT datname FROM pg_database WHERE datistemplate=false ORDER BY datname;" \
  | sed 's/^/     - /'

# ── หา DB ของ MTS เดิม (มีตาราง system_users) ──────────────────────────────
FOUND=""
for db in $(psql "$ADMIN_URL" -tAc \
  "SELECT datname FROM pg_database WHERE datistemplate=false AND datname<>'postgres' ORDER BY datname;"); do
  has=$(psql "postgresql://$DBUSER:$DBPASS@$HOST:$PORT/$db" -tAc \
    "SELECT to_regclass('public.system_users') IS NOT NULL;" 2>/dev/null || echo "f")
  if [ "$has" = "t" ]; then
    FOUND="$db"
    break
  fi
done

if [ -n "$FOUND" ]; then
  echo "==> ✅ พบฐานข้อมูล MTS เดิม: \"$FOUND\" (มีตาราง system_users) — จะใช้ตัวนี้"
  NEWURL="postgresql://$DBUSER:$DBPASS@$HOST:$PORT/$FOUND"
  FRESH=0
else
  echo "==> ไม่พบฐานข้อมูล MTS เดิม — สร้าง mts_prod_db ใหม่"
  psql "$ADMIN_URL" -c "CREATE DATABASE mts_prod_db;" 2>/dev/null \
    || echo "     (mts_prod_db อาจมีอยู่แล้ว — ข้าม)"
  NEWURL="postgresql://$DBUSER:$DBPASS@$HOST:$PORT/mts_prod_db"
  FRESH=1
fi

# ── อัปเดต DATABASE_URL ใน .env (สำรองไฟล์เดิมไว้) ─────────────────────────
echo "==> อัปเดต $ENV_FILE → DATABASE_URL"
cp "$ENV_FILE" "$ENV_FILE.bak.$(date +%Y%m%d-%H%M%S)"
if grep -qE '^DATABASE_URL=' "$ENV_FILE"; then
  sed -i.tmp -E "s|^DATABASE_URL=.*|DATABASE_URL=\"$NEWURL\"|" "$ENV_FILE"
  rm -f "$ENV_FILE.tmp"
else
  echo "DATABASE_URL=\"$NEWURL\"" >> "$ENV_FILE"
fi
echo "     → $NEWURL"

# ── สร้าง schema (เฉพาะกรณี DB ใหม่) ──────────────────────────────────────
if [ "$FRESH" = "1" ]; then
  echo "==> push schema ด้วย drizzle (pnpm db:push)"
  pnpm db:push
fi

# ── seed บัญชีล็อกอิน (upsert — ปลอดภัยกับข้อมูลเดิม) ──────────────────────
echo "==> seed บัญชีล็อกอิน (admin@mts.com / gov@mof.gov.la = demo123)"
pnpm exec tsx --env-file=.env scripts/db/seed_users.ts

echo "==> seed company admin สำหรับ portal (ถ้ามีข้อมูลบริษัทใน DB)"
pnpm exec tsx --env-file=.env scripts/seed-company-admin.ts \
  || echo "     (ข้าม — ยังไม่มีข้อมูลบริษัทใน DB นี้)"

echo
echo "════════════════════════════════════════════════════════════════════"
echo " ✅ เสร็จแล้ว — รีสตาร์ท API (กด Ctrl+C ที่หน้าต่าง pnpm dev แล้วรันใหม่)"
echo "    จากนั้นล็อกอิน:"
echo "      mts-admin-v3 : admin@mts.com / demo123"
echo "      mts-portal-v3: admin@mts.com / demo123"
echo "                     (หรือ company-admin@mts.test / Company@123 ถ้ามีบริษัท)"
echo "════════════════════════════════════════════════════════════════════"
