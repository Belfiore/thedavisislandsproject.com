#!/usr/bin/env bash
# Applies the Resident Stories migrations, in order, to a disposable Postgres and runs the RLS checks.
# Usage: supabase/tests/run-local.sh postgresql://postgres@localhost:5432/postgres
# It creates and drops a database named rs_check. Never point it at a Supabase project.
set -euo pipefail
url="${1:?Give a connection URL to a disposable Postgres server}"
here="$(cd "$(dirname "$0")" && pwd)"
psql "$url" -X -q -c 'drop database if exists rs_check' -c 'create database rs_check'
target="${url%/*}/rs_check"
psql "$target" -X -q -v ON_ERROR_STOP=1 \
  -f "$here/auth-stub.sql" \
  -f "$here/../migrations/0001_resident_stories.sql" \
  -f "$here/../migrations/0002_resident_stories_connected.sql" \
  -f "$here/rls-check.sql" >/dev/null
echo 'Resident Stories migration and RLS checks passed'
psql "$url" -X -q -c 'drop database rs_check'
