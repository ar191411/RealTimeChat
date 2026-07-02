#!/usr/bin/env bash
set -e

# Check if MongoDB is running
if ! pgrep -x mongod > /dev/null 2>&1; then
  echo "ERROR: MongoDB is not running. Please start it first:"
  echo "  sudo systemctl start mongod"
  echo "  # or: mongod --dbpath /your/db/path"
  exit 1
fi

echo "MongoDB is running."

# Free ports if already in use
free_port() {
  local port=$1
  if fuser "$port/tcp" > /dev/null 2>&1; then
    echo "Port $port in use — killing all bound processes..."
    fuser -k -9 "$port/tcp" 2>/dev/null || true
  fi
  # Wait until port is actually free
  local retries=15
  while fuser "$port/tcp" > /dev/null 2>&1; do
    retries=$((retries - 1))
    if [ "$retries" -eq 0 ]; then
      echo "ERROR: Could not free port $port. Aborting."
      exit 1
    fi
    sleep 0.5
  done
}

free_port 3001
free_port 5173

# Cleanup child processes on exit
cleanup() {
  echo ""
  echo "Shutting down..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null
  wait "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null
  echo "Done."
}
trap cleanup INT TERM

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Install dependencies if node_modules is missing
if [ ! -d "$SCRIPT_DIR/backend/node_modules" ]; then
  echo "Installing backend dependencies..."
  (cd "$SCRIPT_DIR/backend" && npm install)
fi

if [ ! -d "$SCRIPT_DIR/frontend/node_modules" ]; then
  echo "Installing frontend dependencies..."
  (cd "$SCRIPT_DIR/frontend" && npm install)
fi

echo "Starting backend..."
cd "$SCRIPT_DIR/backend" && npm run dev &
BACKEND_PID=$!

echo "Starting frontend..."
# Set VITE_ALLOWED_HOSTS before starting — edit this to restrict or expand.
# Examples: 'all'  |  'myserver.local'  |  'host1.local,host2.local'
export VITE_ALLOWED_HOSTS="${VITE_ALLOWED_HOSTS:-all}"
cd "$SCRIPT_DIR/frontend" && npm run dev &
FRONTEND_PID=$!

echo "Backend PID: $BACKEND_PID | Frontend PID: $FRONTEND_PID"
echo "Press Ctrl+C to stop both."

wait "$BACKEND_PID" "$FRONTEND_PID"
