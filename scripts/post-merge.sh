#!/bin/bash
set -e
pnpm install --frozen-lockfile
# Deliberately NOT running any drizzle-kit push here (with or without
# --force). This database has enough history/drift that drizzle-kit's push
# diffing has been observed to emit genuinely invalid AND destructive
# statements even when scoped to code-declared tables via tablesFilter in
# drizzle.config.ts — e.g. it tried to DROP the primary key on
# user_preferences (real data, no replacement applied before an unrelated
# statement failed and aborted the run) and DROP sequences belonging to
# unrelated legacy tables (notifications, taxris_api_logs, etc.) that still
# hold real rows. --force additionally auto-confirms real column/table drops.
# Schema changes must be applied via a reviewed, explicit SQL migration by a
# human/agent — never via unattended `db:push` — until this is revisited.
echo "Skipping automatic schema push (see comment above). Apply schema changes via reviewed migration."
