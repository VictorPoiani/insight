#!/usr/bin/env bash
# Renderiza um banner do Nitro e grava public/nitro/banner/<nome>.mp4 e .webp
# Uso: scripts/nitro-blender/bake_banner.sh <nome> [pasta-temporária]
set -euo pipefail
name="$1"; tmp="${2:-/tmp/nitro-banner}/$name"
here="$(cd "$(dirname "$0")" && pwd)"; root="$here/../.."
rm -rf "$tmp"; mkdir -p "$tmp"
xvfb-run -a blender -b -P "$here/banner.py" -- "$name" "$tmp" 72 1200 12 > "$tmp.log" 2>&1
python3 "$here/banner_post.py" "$tmp" "$root/public/nitro/banner" "$name"
ls -la "$root/public/nitro/banner/$name".*
