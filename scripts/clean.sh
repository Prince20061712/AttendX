#!/usr/bin/env bash
set -euo pipefail

CYAN='\033[0;36m'
GREEN='\033[0;32m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

echo -e "${CYAN}Cleaning development environment...${NC}"

# Define directories to remove
CLEAN_DIRS=(
    "$ROOT_DIR/node_modules"
    "$ROOT_DIR/backend/node_modules"
    "$ROOT_DIR/frontend/node_modules"
    "$ROOT_DIR/backend/coverage"
    "$ROOT_DIR/frontend/coverage"
    "$ROOT_DIR/backend/dist"
    "$ROOT_DIR/frontend/dist"
    "$ROOT_DIR/backend/build"
    "$ROOT_DIR/frontend/build"
)

for DIR in "${CLEAN_DIRS[@]}"; do
    if [ -d "$DIR" ]; then
        rm -rf "$DIR"
        echo -e "${GREEN}✔ Removed ${DIR}${NC}"
    fi
done

# Remove temporary files
find "$ROOT_DIR" -name ".DS_Store" -type f -delete 2>/dev/null || true
find "$ROOT_DIR" -name "*.log" -type f -delete 2>/dev/null || true

echo -e "${GREEN}✔ Cleanup complete!${NC}"
