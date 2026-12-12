#!/usr/bin/env bash
# Footage for this example: four films made by other skills in this repository (code only, the owner's own work),
# rendered into examples/weekend-vlog/footage/ (git-ignored). Run from the repository root. ~20 min on 4 cores.
#   bash vlog-shorts/examples/weekend-vlog/footage.sh
set -e
OUT="$(cd "$(dirname "$0")" && pwd)/footage"; mkdir -p "$OUT"
for p in painted-cinemagraph/examples/spin-cycle embroidery-reel/examples/bibimbap \
         latte-art-pour/examples/matcha-tulip canopy-light-loop/examples/pine-dusk; do
  s=${p%%/*}; [ -f "$OUT/$(basename $p).mp4" ] && continue
  node "$s/scripts/render.mjs" "$p" --out "$OUT"
done
rm -rf "$OUT"/.chunks-* "$OUT"/*.wav
ls -la "$OUT"
