#!/usr/bin/env bash
#
# Builds the app the way production runs it (testing mode OFF, so pages are really cached), starts
# it against a freshly seeded LOCAL database and runs tests/cached-pages.
#
#   npm run test:cached-pages
#
# Same database rules as the other suites: scripts/setup-test-db.sh only accepts a local database
# (or, with USE_EXISTING_DB=1, the one named by TEST_DATABASE_URL, e.g. the CI service container).
set -euo pipefail
cd "$(dirname "$0")/.."

PGPORT="${PGPORT:-5433}"
export TEST_DATABASE_URL="${TEST_DATABASE_URL:-postgresql://postgres@localhost:${PGPORT}/consilium}"
bash scripts/setup-test-db.sh

PORT="${CACHED_PAGES_PORT:-3210}"
BASE="http://localhost:${PORT}"
# Set every variable that points anywhere, so nothing is inherited from .env.local.
export DATABASE_URL="$TEST_DATABASE_URL" DIRECT_URL="$TEST_DATABASE_URL"
export TESTING_MODE_ENABLED=0 E2E_ISOLATED=0
export NEXTAUTH_URL="$BASE" NEXT_PUBLIC_SITE_URL="$BASE" NEXTAUTH_SECRET=local_cached_pages_secret
export NEXT_PUBLIC_SUPABASE_URL=https://example.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=local-anon-key
export SUPABASE_ANON_KEY=local-anon-key SUPABASE_SERVICE_ROLE_KEY=local-service-key
export RESEND_API_KEY='' RESEND_MARKETING_API_KEY='' NEWSLETTER_DELIVERY=disabled
export GOOGLE_CLIENT_ID='' GOOGLE_CLIENT_SECRET='' FRED_API_KEY='' ALPHA_VANTAGE_API_KEY=''
unset NEXT_DIST_DIR

# Next keeps cached query results across builds. Left over from an earlier run they would describe a
# different database, so move them out of the way.
if [ -d .next/cache/fetch-cache ]; then mv .next/cache/fetch-cache "$(mktemp -d)/"; fi

npm run build
npx next start -p "$PORT" > /tmp/consilium-cached-pages-server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do
  curl -sf -o /dev/null "$BASE/api/auth/csrf" && break
  sleep 1
done

CACHED_PAGES_BASE_URL="$BASE" npx vitest run tests/cached-pages
