#!/usr/bin/env bash
# Quick-start script for mts-unified.
# Usage:  ./run.sh
set -e

cd "$(dirname "$0")"

echo "==> Node version:"
node -v
echo "==> npm version:"
npm -v
echo ""

if [ ! -d "node_modules" ]; then
  echo "==> node_modules not found. Installing dependencies..."
  echo "    (This will take 2-5 minutes the first time.)"
  # --legacy-peer-deps because MUI v6 + Radix peer ranges differ slightly.
  npm install --legacy-peer-deps --no-audit --no-fund
else
  echo "==> node_modules already present. Skipping install."
  echo "    (Delete node_modules and re-run to force a fresh install.)"
fi

echo ""
echo "==> Starting Next.js dev server on http://localhost:3000"
echo "    Open these URLs once it says 'Ready':"
echo "      http://localhost:3000/        → Landing"
echo "      http://localhost:3000/login/  → Login (any email + 8-char password)"
echo "      http://localhost:3000/admin   → Admin Portal (after login)"
echo ""
npm run dev
