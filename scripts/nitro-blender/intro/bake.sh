#!/usr/bin/env bash
# Renderiza uma abertura (deitada e em pé) e grava os MP4 em public/nitro/intro/video.
# Uso: scripts/nitro-blender/intro/bake.sh <cena> <pasta-temporaria>
# Precisa de: blender, xvfb-run, ffmpeg, python3 com numpy e PIL.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
scene="$1"; tmp="$2"
dest="$here/../../../public/nitro/intro/video"
mkdir -p "$dest"
for o in land:1600:900 port:900:1600; do
  IFS=: read -r name w h <<<"$o"
  out="$tmp/$scene-$name"; mkdir -p "$out"
  xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P "$here/$scene.py" -- "$out" "$w" "$h" 30 > "$out.log" 2>&1
  ffmpeg -y -loglevel error -framerate 30 -i "$out/f_%04d.png" -c:v libx264 -preset slow -crf 23 \
    -pix_fmt yuv420p -movflags +faststart "$dest/$scene-$name.mp4"
  echo "$scene-$name $(du -k "$dest/$scene-$name.mp4" | cut -f1) KB"
done
