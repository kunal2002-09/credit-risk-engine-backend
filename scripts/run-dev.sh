#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> Starting Docker services"
docker-compose up -d

if [ -d node_modules ]; then
  echo "==> Dependencies already installed (node_modules present)"
else
  echo "==> Installing dependencies"
  npm install --legacy-peer-deps
fi

echo "==> Running database migrations"
npm run migrate

pids=()
start_proc() {
  local name=$1; shift
  echo "==> Starting ${name}"
  "$@" &
  pids+=($!)
}

start_proc "api" npm --workspace apps/api run dev
start_proc "worker" npm --workspace apps/worker run dev
start_proc "web" npm --workspace apps/web run dev

cleanup() {
  echo "==> Stopping dev processes"
  for pid in "${pids[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  if [[ ${SHUTDOWN_SERVICES:-0} == 1 ]]; then
    echo "==> Bringing down docker-compose services"
    docker-compose down
  fi
}
trap cleanup EXIT INT TERM

echo "==> All services running. Press Ctrl+C to stop."
# Bash 5+ has wait -n; fall back for older shells (e.g., macOS default bash 3.2)
if [[ ${BASH_VERSINFO:-0} -ge 5 ]]; then
  while true; do
    wait -n || break
  done
else
  # Wait on each pid; exits when all tracked child processes are done
  for pid in "${pids[@]}"; do
    wait "$pid" || true
  done
fi
