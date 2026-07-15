#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd "$script_dir/.." && pwd)"

echo "== Smart Attendance: install all dependencies =="

if ! command -v npm >/dev/null 2>&1; then
  echo "ERROR: npm is not installed. Install Node.js first."
  exit 1
fi

install_dir() {
  local target_dir="$1"
  local label="$2"

  if [ ! -f "$target_dir/package.json" ]; then
    echo "Skipping $label (package.json not found)"
    return 0
  fi

  echo "Installing $label dependencies in $target_dir"
  if [ -f "$target_dir/package-lock.json" ]; then
    npm ci --no-fund --no-audit --prefix "$target_dir"
  else
    npm install --no-fund --no-audit --prefix "$target_dir"
  fi
}

install_dir "$repo_root" "repo root"
install_dir "$repo_root/smart-attendance-system/server" "server"
install_dir "$repo_root/smart-attendance-system/client" "client"

echo "All available dependencies are installed."