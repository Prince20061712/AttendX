#!/usr/bin/env bash
set -euo pipefail

CYAN='\033[0;36m'
GREEN='\033[0;32m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo -e "${CYAN}Starting development environment...${NC}"
echo -e "${GREEN}Backend URL: http://localhost:5001${NC}"
echo -e "${GREEN}Frontend URL: http://localhost:3000${NC}"
echo -e "${GREEN}API URL: http://localhost:5001/api${NC}"
echo ""

# Trap SIGINT to kill both background processes when the user presses Ctrl+C
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT

"$SCRIPT_DIR/run_backend.sh" &
BACKEND_PID=$!

"$SCRIPT_DIR/run_frontend.sh" &
FRONTEND_PID=$!

wait $BACKEND_PID $FRONTEND_PID
