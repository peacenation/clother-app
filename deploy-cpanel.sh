#!/usr/bin/env bash
set -euo pipefail

APP_SOURCE="${APP_SOURCE:-/home/dejbyayodeji/applications/clother-app}"
PUBLIC_DIR="${PUBLIC_DIR:-/home/dejbyayodeji/public_html}"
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

step_start=$SECONDS
step() { echo; echo "==> $1 (+$((SECONDS - step_start))s so far)"; }

# Reinstall dependencies only when package-lock.json changed since the last
# successful install (npm ci wipes node_modules — the slowest step on shared hosting).
# Force a clean install with FORCE_INSTALL=1.
LOCK_STAMP="node_modules/.deploy-lock-hash"
lock_hash="$( (cat package-lock.json 2>/dev/null || cat package.json) | cksum | cut -d' ' -f1)"
if [[ "${FORCE_INSTALL:-0}" == "1" || ! -d node_modules || "$(cat "$LOCK_STAMP" 2>/dev/null)" != "$lock_hash" ]]; then
  step "Installing dependencies"
  # --include=dev: the build needs devDependencies even if NODE_ENV=production.
  # cPanel's Node.js app (CloudLinux nodevenv) makes node_modules a symlink;
  # `npm ci` would delete it, so use `npm install` there.
  if [[ -f package-lock.json && ! -L node_modules ]]; then
    npm ci --include=dev --no-audit --no-fund
  else
    npm install --include=dev --no-audit --no-fund
  fi
  echo "$lock_hash" > "$LOCK_STAMP"
else
  step "Dependencies unchanged — skipping install"
fi

if [[ "$RUN_DB_PUSH" == "1" ]]; then
  step "Pushing database schema"
  npm run db:push
fi

# Type-checking is the slowest part of `next build` on a throttled CPU. It is
# safe to skip on the server when the same commit already passed `npm run typecheck`.
# Usage: SKIP_TYPECHECK=1 bash deploy-cpanel.sh
# Limit build workers: shared hosting caps processes per account and Next would
# otherwise spawn one per server core (fails with `spawn ... EAGAIN`).
export NEXT_BUILD_CPUS="${NEXT_BUILD_CPUS:-1}"
step "Building (SKIP_TYPECHECK=${SKIP_TYPECHECK:-0}, NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS)"
NEXT_TELEMETRY_DISABLED=1 npm run build
step "Build finished"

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
mkdir -p "$PUBLIC_DIR/.next/static"
copy_directory "$APP_SOURCE/.next/static" "$PUBLIC_DIR/.next/static"
if [[ -d "$APP_SOURCE/public" ]]; then
  mkdir -p "$PUBLIC_DIR/public"
  copy_directory "$APP_SOURCE/public" "$PUBLIC_DIR/public"
fi

# Never copy .env files into a web-served directory. Server-side secrets must be
# set as environment variables in cPanel → Setup Node.js App.
rm -f "$PUBLIC_DIR"/.env "$PUBLIC_DIR"/.env.* 2>/dev/null || true

chmod 755 "$PUBLIC_DIR/server.js"

echo
echo "Done in $((SECONDS - step_start))s."
echo "Deployment files installed at: $PUBLIC_DIR"
echo "In cPanel Setup Node.js App, use:"
echo "  Application root: $PUBLIC_DIR"
echo "  Startup file: server.js"
echo "  Application URL: dejbyayodeji.com"
echo
echo "Set these as environment variables in Setup Node.js App (not as files in $PUBLIC_DIR):"
echo "  DATABASE_URL, BETTER_AUTH_SECRET, NEXT_PUBLIC_APP_URL, ZEPTOMAIL_*, MAIL_FROM,"
echo "  R2_*, FLW_SECRET_KEY, FLW_WEBHOOK_HASH, FLW_BASE_URL"
echo "Then restart the application and run: curl -I https://dejbyayodeji.com"
