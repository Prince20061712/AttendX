#!/usr/bin/env bash
set -euo pipefail

echo "== Smart Attendance: setup & test helper =="

# Ensure profile file exists for zsh
PROFILE="$HOME/.zshrc"
if [ ! -f "$PROFILE" ]; then
  echo "Creating $PROFILE"
  touch "$PROFILE"
fi

export NVM_DIR="$HOME/.nvm"

if ! command -v nvm >/dev/null 2>&1; then
  echo "nvm not found — installing nvm..."
  curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.5/install.sh | bash
  # Ensure nvm is available in this session
  export NVM_DIR="$HOME/.nvm"
  [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
else
  echo "nvm is already installed"
  export NVM_DIR="$HOME/.nvm"
  [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
fi

echo "Installing latest LTS Node.js via nvm..."
nvm install --lts
nvm use --lts

echo "Node: $(node -v)"
echo "Npm: $(npm -v)"

# Move to server directory
SERVER_DIR="$(pwd)/smart-attendance-system/server"
if [ ! -d "$SERVER_DIR" ]; then
  # Fallback when script is run from repo root
  SERVER_DIR="$(dirname "$0")/../smart-attendance-system/server"
fi
SERVER_DIR="$(cd "$SERVER_DIR" && pwd)"

if [ ! -d "$SERVER_DIR" ]; then
  echo "ERROR: server directory not found: $SERVER_DIR"
  exit 2
fi

cd "$SERVER_DIR"

echo "Running npm install in $SERVER_DIR"
npm install

echo "Running npm test"
if npm test; then
  echo "Tests completed successfully"
  exit 0
else
  echo "Some tests failed — see output above"
  exit 1
fi
