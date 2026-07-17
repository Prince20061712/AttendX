#!/usr/bin/env bash
set -euo pipefail

CYAN='\033[0;36m'
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"

if [ ! -d "$BACKEND_DIR" ] || [ ! -f "$BACKEND_DIR/package.json" ]; then
    echo -e "${RED}✖ Error: Backend directory or package.json not found.${NC}"
    exit 1
fi

cd "$BACKEND_DIR"

if [ ! -d "node_modules" ]; then
    echo "node_modules missing. Running npm install..."
    npm install --silent
fi

echo -e "${CYAN}Running automated tests...${NC}"

START_TIME=$(date +%s)

set +e
npm test
EXIT_CODE=$?
set -e

if [ $EXIT_CODE -eq 0 ]; then
    STATUS="${GREEN}Passed${NC}"
else
    STATUS="${RED}Failed${NC}"
fi

END_TIME=$(date +%s)
EXECUTION_TIME=$((END_TIME - START_TIME))

echo ""
echo -e "=========================="
echo -e "Test Summary:"
echo -e "Status: ${STATUS}"
echo -e "Execution time: ${EXECUTION_TIME}s"
echo -e "=========================="

exit $EXIT_CODE
