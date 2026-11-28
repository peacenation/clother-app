#!/usr/bin/env bash
# Deploy CLOTHER on cPanel (CloudLinux Node.js app / Passenger).
#
# The Node.js app runs in place from APP_SOURCE with startup file server.js.
# This script: activates the nodevenv, optionally updates the code, installs
# dependencies, builds into .next-build, swaps it in, restarts Passenger and
# health-checks the site. The previous build is kept for ROLLBACK=1.
#
# Usage (over SSH):
#   bash deploy-cpanel.sh                                  # build what's checked out
#   DEPLOY_REF=main bash deploy-cpanel.sh                  # update to origin/main first
#   DEPLOY_REF=pull/1/head bash deploy-cpanel.sh           # update to PR #1 first
#   RUN_DB_PUSH=1 bash deploy-cpanel.sh                    # also apply schema changes
#   ROLLBACK=1 bash deploy-cpanel.sh                       # swap back to the previous build
#
# Options: SKIP_TYPECHECK=1 (default 1), FORCE_INSTALL=1, NEXT_BUILD_CPUS (default 1),
#          SKIP_RESTART=1, SKIP_HEALTHCHECK=1, NODEVENV_ACTIVATE=/path/to/bin/activate
set -euo pipefail

APP_SOURCE="${APP_SOURCE:-/home/dejbyayodeji/applications/clother-app}"
PASSENGER_LOG="${PASSENGER_LOG:-$HOME/logs/clother.log}"
DEPLOY_LOG="${DEPLOY_LOG:-$HOME/logs/clother-deploy.log}"
RUN_DB_PUSH="${RUN_DB_PUSH:-0}"
export SKIP_TYPECHECK="${SKIP_TYPECHECK:-1}"
export NEXT_BUILD_CPUS="${NEXT_BUILD_CPUS:-1}"
export NEXT_TELEMETRY_DISABLED=1

fail() { echo; echo "✗ $*" >&2; exit 1; }
step_start=$SECONDS
step() { echo; echo "==> $1 (+$((SECONDS - step_start))s)"; }

[[ -f "$APP_SOURCE/package.json" ]] || fail "package.json not found in $APP_SOURCE (set APP_SOURCE)."

# --- Run from a private copy, logging through a plain pipe ------------------
# 1. DEPLOY_REF runs `git reset`, which can rewrite this file while bash is
#    still reading it — so execute a temporary copy instead.
# 2. CloudLinux CageFS has no /dev/fd, so `exec > >(tee ...)` fails there;
#    a normal pipe into tee works everywhere.
if [[ -z "${_DEPLOY_CHILD:-}" ]]; then
  mkdir -p "$(dirname "$DEPLOY_LOG")"
  self_copy="$(mktemp "${TMPDIR:-/tmp}/clother-deploy.XXXXXX")"
  cp "${BASH_SOURCE[0]}" "$self_copy"
  set +e
  _DEPLOY_CHILD=1 bash "$self_copy" "$@" 2>&1 | tee -a "$DEPLOY_LOG"
  status=${PIPESTATUS[0]}
  rm -f "$self_copy"
  exit "$status"
fi

cd "$APP_SOURCE"
echo; echo "######## deploy $(date '+%Y-%m-%d %H:%M:%S')"
if command -v flock >/dev/null; then
  exec 9>"$APP_SOURCE/.deploy.lock"
  flock -n 9 || fail "Another deploy is already running."
fi

# --- 1. Node virtual environment (CloudLinux nodevenv) ----------------------
# Running npm outside the nodevenv turns node_modules into a real folder and
# the app then fails to start. Activate it automatically.
if [[ -z "${VIRTUAL_ENV:-}" ]]; then
  if [[ -z "${NODEVENV_ACTIVATE:-}" ]]; then
    rel="${APP_SOURCE#"$HOME"/}"
    NODEVENV_ACTIVATE="$(ls -d "$HOME/nodevenv/$rel"/*/bin/activate 2>/dev/null | sort -V | tail -1 || true)"
  fi
  if [[ -n "$NODEVENV_ACTIVATE" && -f "$NODEVENV_ACTIVATE" ]]; then
    set +u
    # shellcheck disable=SC1090
    source "$NODEVENV_ACTIVATE"
    set -u
    cd "$APP_SOURCE"
    echo "Activated nodevenv: $NODEVENV_ACTIVATE"
  fi
fi
command -v node >/dev/null || fail "Node.js is not available."
echo "Node $(node -v), npm $(npm -v)"

if [[ -n "${VIRTUAL_ENV:-}" && -d node_modules && ! -L node_modules ]]; then
  fail "node_modules is a real folder, but cPanel expects a symlink to the nodevenv.
  Fix: mv node_modules ~/node_modules.broken-$(date +%s)   then click 'Run NPM Install'
  in cPanel → Setup Node.js App, then run this script again."
fi

# --- Rollback: swap the previous build back in --------------------------------
if [[ "${ROLLBACK:-0}" == "1" ]]; then
  [[ -d .next-prev ]] || fail "No previous build (.next-prev) to roll back to."
  step "Rolling back to the previous build"
  mv .next .next-failed-$$ && mv .next-prev .next && mv .next-failed-$$ .next-prev
  SKIP_BUILD=1
fi

# --- 2. Environment checks ---------------------------------------------------
# Value from the shell environment, else .env.production, else .env (Next's order).
env_get() {
  local key="$1" val="${!1:-}"
  if [[ -z "$val" ]]; then
    for f in .env.production .env; do
      [[ -f "$f" ]] || continue
      val="$(grep -E "^${key}=" "$f" | tail -1 | cut -d= -f2- | sed -E 's/^"(.*)"$/\1/; s/^'"'"'(.*)'"'"'$/\1/')"
      [[ -n "$val" ]] && break
    done
  fi
  printf '%s' "$val"
}
APP_URL="$(env_get NEXT_PUBLIC_APP_URL)"
[[ -n "$(env_get DATABASE_URL)" ]] || fail "DATABASE_URL is not set (shell, .env.production or .env)."
[[ "$APP_URL" =~ ^https?://[^[:space:]]+$ ]] || fail "NEXT_PUBLIC_APP_URL is missing or malformed: '$APP_URL'"
secret="$(env_get BETTER_AUTH_SECRET)"
if [[ ${#secret} -lt 32 || "$secret" == *paste-32-plus* ]]; then
  fail "BETTER_AUTH_SECRET is missing, a placeholder, or shorter than 32 characters.
  Generate one with: openssl rand -base64 48"
fi
[[ "$APP_URL" == https://* ]] || echo "⚠ NEXT_PUBLIC_APP_URL is not https: $APP_URL"

if [[ "${SKIP_BUILD:-0}" != "1" ]]; then
  # --- 3. Update code (optional) ---------------------------------------------
  if [[ -n "${DEPLOY_REF:-}" ]]; then
    step "Updating code to origin $DEPLOY_REF"
    git diff --quiet && git diff --cached --quiet \
      || fail "Tracked files have local edits on the server (see 'git status'). Commit or discard them first."
    git fetch origin "$DEPLOY_REF"
    git reset --hard FETCH_HEAD   # never `git clean`: it would delete cPanel's files
  fi
  echo "Deploying commit: $(git log --oneline -1 2>/dev/null || echo unknown)"

  # --- 4. Dependencies (only when package-lock.json changed) ------------------
  LOCK_STAMP="node_modules/.deploy-lock-hash"
  lock_hash="$( (cat package-lock.json 2>/dev/null || cat package.json) | cksum | cut -d' ' -f1)"
  if [[ "${FORCE_INSTALL:-0}" == "1" || ! -e node_modules || "$(cat "$LOCK_STAMP" 2>/dev/null)" != "$lock_hash" ]]; then
    step "Installing dependencies"
    # --include=dev: the build needs devDependencies even if NODE_ENV=production.
    # `npm ci` deletes node_modules (the nodevenv symlink), so use install there.
    if [[ -z "${VIRTUAL_ENV:-}" && -f package-lock.json ]]; then
      npm ci --include=dev --no-audit --no-fund
    else
      npm install --include=dev --no-audit --no-fund
    fi
    echo "$lock_hash" > "$LOCK_STAMP"
  else
    step "Dependencies unchanged — skipping install"
  fi

  if [[ "$RUN_DB_PUSH" == "1" ]]; then
    step "Applying database schema"
    DATABASE_URL="$(env_get DATABASE_URL)" npm run db:push
  fi

  # --- 5. Build into .next-build so the live site keeps serving meanwhile -----
  step "Building (SKIP_TYPECHECK=$SKIP_TYPECHECK, NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS)"
  rm -rf .next-build
  NEXT_DIST_DIR=.next-build npm run build
  [[ -f .next-build/BUILD_ID ]] || fail "Build produced no BUILD_ID; the live site was not changed."

  step "Swapping in the new build (previous kept in .next-prev)"
  rm -rf .next-prev
  [[ -d .next ]] && mv .next .next-prev
  mv .next-build .next
fi

# --- 6. Restart Passenger -----------------------------------------------------
if [[ "${SKIP_RESTART:-0}" != "1" ]]; then
  step "Restarting the app"
  mkdir -p tmp && touch tmp/restart.txt
fi

# --- 7. Health check ------------------------------------------------------------
if [[ "${SKIP_HEALTHCHECK:-0}" != "1" ]] && command -v curl >/dev/null; then
  step "Health check: $APP_URL"
  check() { curl -s -o /dev/null -m 30 -w '%{http_code}' "$1" || true; }
  ok=0
  for attempt in 1 2 3 4 5 6 7 8 9 10; do
    home="$(check "$APP_URL/")"
    # get-session touches auth + database; 200 even when signed out.
    auth="$(check "$APP_URL/api/auth/get-session")"
    echo "  attempt $attempt: / → $home, /api/auth/get-session → $auth"
    if [[ "$home" == 200 && "$auth" == 200 ]]; then ok=1; break; fi
    sleep 6
  done
  if [[ "$ok" != 1 ]]; then
    echo
    echo "Last lines of $PASSENGER_LOG:"
    tail -n 40 "$PASSENGER_LOG" 2>/dev/null || echo "  (log not found)"
    fail "Health check failed. If the previous build worked, run: ROLLBACK=1 bash deploy-cpanel.sh"
  fi
fi

echo
echo "✓ Deployed in $((SECONDS - step_start))s — $APP_URL"
echo "  Log: $DEPLOY_LOG"
