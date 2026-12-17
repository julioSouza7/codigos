#!/usr/bin/env bash
# Versão para postar pelo Chrome (a ferramenta de upload do Claude in Chrome aceita até ~10,4 MB por arquivo):
#   bash videos/trilha/curto/tiktok.sh <entrada.mp4> <saída.mp4> [MB, padrão 9.5]
# 1080x1920, 30 fps, H.264 em 2 passes com o bitrate calculado para o arquivo ficar em ~MB, áudio AAC 128k.
set -euo pipefail
IN=$(realpath "$1"); OUT=$(realpath -m "$2"); MB=${3:-9.5}; T=$(mktemp -d)
DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$IN")
VK=$(python3 -c "print(int($MB*1024*1024*8/$DUR/1000*0.985 - 128))")   # kbit/s de vídeo (1,5% de folga para o contêiner)
(cd "$T" && ffmpeg -v error -y -i "$IN" -c:v libx264 -preset slow -b:v ${VK}k -pass 1 -vf "scale=1080:1920,fps=30" -pix_fmt yuv420p -an -f mp4 /dev/null \
 && ffmpeg -v error -y -i "$IN" -c:v libx264 -preset slow -b:v ${VK}k -pass 2 -vf "scale=1080:1920,fps=30" -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$OUT")
rm -rf "$T"
echo "tiktok: $OUT  vídeo ${VK} kbit/s  $(stat -c %s "$OUT") bytes"
