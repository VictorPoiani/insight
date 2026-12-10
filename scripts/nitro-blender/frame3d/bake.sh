#!/usr/bin/env bash
# Renderiza molduras 3D e grava os WebP em public/nitro/frames3d.
# Uso: scripts/nitro-blender/frame3d/bake.sh <pasta-temporaria> <moldura> [<moldura> ...]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; dest="$here/../../../public/nitro/frames3d"
tmp="$1"; shift
for m in "$@"; do
  out="$tmp/$m"; mkdir -p "$out"; find "$out" -name 'f_*.png' -delete
  xvfb-run -a blender -b -P "$here/frame3d.py" -- "$m" "$out" 512 24 > "$out.log" 2>&1
  python3 "$here/post.py" "$out" "$dest" "$m"
done
