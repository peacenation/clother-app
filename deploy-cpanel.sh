#!/usr/bin/env bash
set -euo pipefail

APP_SOURCE="${APP_SOURCE:-/applications/clother-app}"
PUBLIC_DIR="${PUBLIC_DIR:-/public_html}"
RUN_DB_PUSH="${RUN_DB_PUSH:-0}"

if [[ ! -d "$APP_SOURCE" ]]; then
  echo "Error: application source folder not found: $APP_SOURCE" >&2
  exit 1
fi

if [[ ! -f "$APP_SOURCE/package.json" ]]; then
  echo "Error: package.json not found in $APP_SOURCE" >&2
  exit 1
fi

cd "$APP_SOURCE"

if [[ ! -f .env.local ]] && [[ ! -f .env.production ]]; then
  echo "Error: create .env.production or .env.local before deploying." >&2
  echo "At minimum: DATABASE_URL, BETTER_AUTH_SECRET, NEXT_PUBLIC_APP_URL" >&2
  exit 1
fi

if [[ -z "${DATABASE_URL:-}" ]] && ! grep -q '^DATABASE_URL=' .env.production 2>/dev/null && ! grep -q '^DATABASE_URL=' .env.local 2>/dev/null; then
  echo "Error: DATABASE_URL is missing from the deployment environment or .env file." >&2
  exit 1
fi

if [[ -z "${NEXT_PUBLIC_APP_URL:-}" ]] && ! grep -q '^NEXT_PUBLIC_APP_URL=' .env.production 2>/dev/null && ! grep -q '^NEXT_PUBLIC_APP_URL=' .env.local 2>/dev/null; then
  echo "Error: NEXT_PUBLIC_APP_URL is missing from the deployment environment or .env file." >&2
  exit 1
fi

command -v node >/dev/null || { echo "Error: Node.js is not available." >&2; exit 1; }
command -v npm >/dev/null || { echo "Error: npm is not available." >&2; exit 1; }

if [[ -f package-lock.json ]]; then
  npm ci
else
  npm install
fi

if [[ "$RUN_DB_PUSH" == "1" ]]; then
  npm run db:push
fi

npm run build

STANDALONE="$APP_SOURCE/.next/standalone"
if [[ ! -f "$STANDALONE/server.js" ]]; then
  echo "Error: standalone build was not created. Check next.config.mjs output setting." >&2
  exit 1
fi

mkdir -p "$PUBLIC_DIR"

copy_directory() {
  local source="$1"
  local destination="$2"

  if command -v rsync >/dev/null; then
    rsync -a "$source/" "$destination/"
  else
    mkdir -p "$destination"
    cp -a "$source/." "$destination/"
  fi
}

# Deploy the standalone server and runtime files without deleting cPanel-managed files.
copy_directory "$STANDALONE" "$PUBLIC_DIR"

# Next.js standalone output does not include public/static assets by default.
mkdir -p "$PUBLIC_DIR/public" "$PUBLIC_DIR/.next/static"
copy_directory "$APP_SOURCE/public" "$PUBLIC_DIR/public"
copy_directory "$APP_SOURCE/.next/static" "$PUBLIC_DIR/.next/static"

chmod 755 "$PUBLIC_DIR/server.js"

echo
echo "Deployment files installed at: $PUBLIC_DIR"
echo "In cPanel Setup Node.js App, use:"
echo "  Application root: $PUBLIC_DIR"
echo "  Startup file: server.js"
echo "  Application URL: dejbyayodeji.com"
echo "Then restart the application and run: curl -I https://dejbyayodeji.com"
