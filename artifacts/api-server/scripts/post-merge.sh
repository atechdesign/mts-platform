#!/bin/bash
set -e
pnpm install --frozen-lockfile
# Use --force flag to skip interactive prompts for constraint changes
pnpm --filter db push-force
