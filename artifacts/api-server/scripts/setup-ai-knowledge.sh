#!/bin/bash
# Setup AI Knowledge feature — applies DB migration and seeds default entries.
# Usage: ./scripts/setup-ai-knowledge.sh
# Prerequisites: .env loaded with DATABASE_URL

set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )/.." && pwd )"
cd "$DIR"

# Load env
if [ -f .env ]; then
  set -a
  . .env
  set +a
fi

if [ -z "$DATABASE_URL" ]; then
  echo "ERROR: DATABASE_URL not set in .env"
  exit 1
fi

echo "============================================"
echo "  MTS AI Knowledge — DB Setup"
echo "============================================"
echo "Database: $(echo $DATABASE_URL | sed 's|://[^@]*@|://***@|')"
echo ""

echo "1. Rebuilding @workspace/db package types..."
cd packages/db
npx tsc -p tsconfig.json
cd ../..

echo ""
echo "2. Applying migration 0006_add_ai_knowledge.sql..."
if command -v psql >/dev/null 2>&1; then
  psql "$DATABASE_URL" -f packages/db/drizzle/0006_add_ai_knowledge.sql
else
  echo "   (psql not found — using node-based runner)"
  node --input-type=module -e "
    import pg from 'pg';
    import fs from 'node:fs';
    const sql = fs.readFileSync('packages/db/drizzle/0006_add_ai_knowledge.sql', 'utf8');
    const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    await c.query(sql);
    await c.end();
    console.log('   ✓ migration applied');
  "
fi

echo ""
echo "3. Verifying tables..."
if command -v psql >/dev/null 2>&1; then
  psql "$DATABASE_URL" -c "
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public'
    AND table_name LIKE 'ai_%'
    ORDER BY table_name;
  "
else
  node --input-type=module -e "
    import pg from 'pg';
    const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    const r = await c.query(\"SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_name LIKE 'ai_%' ORDER BY table_name\");
    console.table(r.rows);
    await c.end();
  "
fi

echo ""
echo "4. Seed entries:"
if command -v psql >/dev/null 2>&1; then
  psql "$DATABASE_URL" -c "SELECT id, title, category, target_role, status FROM ai_knowledge_entries;"
else
  node --input-type=module -e "
    import pg from 'pg';
    const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
    await c.connect();
    const r = await c.query('SELECT id, title, category, target_role, status FROM ai_knowledge_entries');
    console.table(r.rows);
    await c.end();
  "
fi

echo ""
echo "============================================"
echo "  Done. Next steps:"
echo "  - Restart API server (./run.sh)"
echo "  - Open http://localhost:3000/ai-knowledge"
echo "  - Run ./scripts/test-ai-chat.sh to verify"
echo "============================================"
