#!/usr/bin/env bash
# Builds the single-file game: outlands/breakpoint.html
set -euo pipefail
cd "$(dirname "$0")"
OUT=../breakpoint.html
# assets/ (CC0 art: Poly Haven skies, Quaternius characters) are embedded as data URIs, so the game stays one file
GEN=$(mktemp)
{ echo "const ASSETS = {"
  for f in assets/*; do [ -f "$f" ] || continue; n=$(basename "$f"); k=${n%.*}; case "$n" in *.json) printf '  "%s": ' "$k"; cat "$f"; echo ','; continue;; *.jpg) m=image/jpeg;; *.png) m=image/png;; *.glb) m=model/gltf-binary;; *) continue;; esac
    printf '  "%s": "data:%s;base64,' "$k" "$m"; base64 -w0 "$f"; echo '",'; done
  echo "};"; } > "$GEN"
cat src/00-head.html "$GEN" src/*.js src/99-tail.html > "$OUT"; rm -f "$GEN"
echo "Built $OUT ($(wc -c < "$OUT") bytes)"
