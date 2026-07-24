#!/bin/bash
set -e

echo "=== Production cleanup: removing build caches to reduce image size ==="

# 1. Remove the pnpm content-addressable store (2.2 GB).
#    Safe to delete: node_modules/.pnpm entries are hard links to the same
#    inodes, so files remain accessible via those links even after the store
#    directory is removed.
echo "[1/4] Removing pnpm store (~2.2 GB)..."
rm -rf /home/runner/workspace/.local/share/pnpm/store/ 2>/dev/null || true

# 2. Remove Next.js build cache (~971 MB).
#    The portal runs from .next/standalone at runtime; the cache is only
#    used to speed up incremental rebuilds, which don't happen in production.
echo "[2/4] Removing portal .next/cache (~971 MB)..."
rm -rf artifacts/portal/.next/cache/ 2>/dev/null || true

# 3. Remove general workspace tool caches.
echo "[3/4] Removing workspace .cache/..."
rm -rf /home/runner/workspace/.cache/ 2>/dev/null || true

# 4. Remove Expo / Metro caches (populated during mobile build).
echo "[4/4] Removing Expo/Metro caches..."
rm -rf artifacts/mobile/.expo/ 2>/dev/null || true
rm -rf /tmp/metro-* /tmp/haste-map-* 2>/dev/null || true

echo "=== Cleanup complete. Estimated savings: ~3.2 GB ==="
