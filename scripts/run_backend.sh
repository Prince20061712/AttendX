#!/usr/bin/env bash
set -euo pipefail

CYAN='\033[0;36m'
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"

if ! command -v node >/dev/null 2>&1; then
    echo -e "${RED}✖ Error: Node.js is not installed.${NC}"
    exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
    echo -e "${RED}✖ Error: npm is not installed.${NC}"
    exit 1
fi

if [ ! -d "$BACKEND_DIR" ] || [ ! -f "$BACKEND_DIR/package.json" ]; then
    echo -e "${RED}✖ Error: Backend directory or package.json not found.${NC}"
    exit 1
fi

cd "$BACKEND_DIR"

if [ ! -d "node_modules" ]; then
    echo "node_modules missing. Running npm install..."
    npm install --silent
fi

PORT=5001
if [ -f ".env" ]; then
    ENV_PORT=$(grep -E "^PORT=" .env | cut -d '=' -f2 || true)
    if [ -n "$ENV_PORT" ]; then
        PORT="$ENV_PORT"
    fi
fi

ENV="development"
if [ -f ".env" ]; then
    ENV_VAL=$(grep -E "^NODE_ENV=" .env | cut -d '=' -f2 || true)
    if [ -n "$ENV_VAL" ]; then
        ENV="$ENV_VAL"
    fi
fi

echo -e "${CYAN}Backend running${NC}"
echo -e "${GREEN}Port: ${PORT}${NC}"
echo -e "${GREEN}Environment: ${ENV}${NC}"

npm run dev
