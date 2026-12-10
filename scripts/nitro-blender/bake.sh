#!/usr/bin/env bash
# Renderiza um efeito no Blender e grava os WebP em public/nitro/frames.
# Uso: scripts/nitro-blender/bake.sh <efeito> [pasta-temporária]
# Loop: 30 quadros a 256 px (2,5 s a 12 fps) · parado: 768 px reduzido para 384.
# Requer: blender (4.x) e python3 com numpy, Pillow e OpenEXR (pip install OpenEXR).
set -euo pipefail
fx="$1"; tmp="${2:-/tmp/nitro-blender}/$fx"
here="$(cd "$(dirname "$0")" && pwd)"; root="$here/../.."
rm -rf "$tmp"; mkdir -p "$tmp"
blender -b -P "$here/ring.py" -- "$fx" "$tmp/anim" 30 256 24 > "$tmp/anim.log" 2>&1
blender -b -P "$here/ring.py" -- "$fx" "$tmp/still" 1 768 64 > "$tmp/still.log" 2>&1
python3 "$here/post.py" "$tmp/anim" "$root/public/nitro/frames" "$fx" anim
python3 "$here/post.py" "$tmp/still" "$root/public/nitro/frames" "$fx" still
ls -la "$root/public/nitro/frames/$fx"-*
