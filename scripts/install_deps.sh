#!/usr/bin/env bash
set -euo pipefail

GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "Installing project dependencies..."

if [ -f "$ROOT_DIR/backend/package.json" ]; then
    cd "$ROOT_DIR/backend"
    npm install --silent
    echo -e "${GREEN}✔ Backend dependencies installed${NC}"
else
    echo -e "${RED}✖ Error: Backend package.json not found${NC}"
    exit 1
fi

if [ -f "$ROOT_DIR/frontend/package.json" ]; then
    cd "$ROOT_DIR/frontend"
    npm install --silent
    echo -e "${GREEN}✔ Frontend dependencies installed${NC}"
else
    echo -e "${RED}✖ Error: Frontend package.json not found${NC}"
    exit 1
fi