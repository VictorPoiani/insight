#!/usr/bin/env bash
# Renderiza as reações Nitro em 3D e grava em public/nitro/react.
# Uso: scripts/nitro-blender/react_bake.sh <pasta-temporária> [reações...]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; tmp="$1"; shift
dest="$here/../../public/nitro/react"; mkdir -p "$dest"
list=("$@"); [ ${#list[@]} -eq 0 ] && list=(fire heart rocket rainbow crown book)
for r in "${list[@]}"; do
  mkdir -p "$tmp/$r"
  blender -b -P "$here/react.py" -- "$r" "$tmp/$r" 192 24 48 > "$tmp/$r.log" 2>&1
  python3 "$here/react_post.py" "$tmp/$r" "$dest" "$r"
done
