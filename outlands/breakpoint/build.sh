#!/usr/bin/env bash
# Builds the single-file game: outlands/breakpoint.html
set -euo pipefail
cd "$(dirname "$0")"
OUT=../breakpoint.html
cat src/00-head.html src/*.js src/99-tail.html > "$OUT"
echo "Built $OUT ($(wc -c < "$OUT") bytes)"
