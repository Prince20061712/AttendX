#!/usr/bin/env bash
set -euo pipefail

CYAN='\033[0;36m'
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
FRONTEND_DIR="$ROOT_DIR/frontend"

if [ ! -d "$FRONTEND_DIR" ] || [ ! -f "$FRONTEND_DIR/package.json" ]; then
    echo -e "${RED}✖ Error: Frontend directory or package.json not found.${NC}"
    exit 1
fi

# Determine Backend Port from .env
BACKEND_PORT=5001
if [ -f "$ROOT_DIR/backend/.env" ]; then
    ENV_PORT=$(grep -E "^PORT=" "$ROOT_DIR/backend/.env" | cut -d '=' -f2 || true)
    if [ -n "$ENV_PORT" ]; then
        # Trim whitespace or carriage returns just in case
        BACKEND_PORT=$(echo "$ENV_PORT" | tr -d '[:space:]')
    fi
fi

cd "$FRONTEND_DIR"

if [ ! -d "node_modules" ]; then
    echo "node_modules missing. Running npm install..."
    npm install --silent
fi

# Detect Vite
if grep -q '"vite"' package.json; then
    echo -e "${CYAN}Starting Vite dev server...${NC}"
    npm run dev
else
    echo -e "${CYAN}Starting static server...${NC}"
    echo -e "${GREEN}Local URL: http://localhost:3000${NC}"
    echo -e "${CYAN}Proxying API requests to backend (Port ${BACKEND_PORT})...${NC}"
    npx -y http-server . -p 3000 --proxy "http://localhost:${BACKEND_PORT}" -c-1
fi
