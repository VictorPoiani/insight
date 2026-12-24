#!/usr/bin/env bash
# Renderiza as medalhas das patentes e o selo Nitro e grava em public/nitro/medal.
# Uso: scripts/nitro-blender/medal_bake.sh <pasta-temporária> [peças...]
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; tmp="$1"; shift
dest="$here/../../public/nitro/medal"; mkdir -p "$dest"
list=("$@"); [ ${#list[@]} -eq 0 ] && list=(tier-1 tier-2 tier-3 tier-4 tier-5 nitro)
for p in "${list[@]}"; do
  mkdir -p "$tmp/$p"
  blender -b -P "$here/medal.py" -- "$p" "$tmp/$p" 192 24 48 > "$tmp/$p.log" 2>&1
  python3 "$here/react_post.py" "$tmp/$p" "$dest" "$p" 64
done
