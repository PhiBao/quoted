#!/usr/bin/env bash
set -euo pipefail
BASE="${BASE:-https://quoted-desk.fly.dev}"
echo "health:"; curl -fsS "$BASE/health"; echo
echo "quote:"; curl -fsS "$BASE/api/quote"; echo
echo "status:"; curl -fsS "$BASE/api/status" | head -c 400; echo
echo "hcs:"; curl -fsS "$BASE/api/hcs" | head -c 400; echo
echo "proof links:"; curl -fsS "$BASE/proof" | grep -oE 'hashscan.io/testnet/(account|topic)/[^"]+' | head
