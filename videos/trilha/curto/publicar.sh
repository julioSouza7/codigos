#!/usr/bin/env bash
# Confere o render e copia para videos/novos/<pasta>/:  bash videos/trilha/curto/publicar.sh <episódio> <pasta>   (ex.: braco curto-queda-de-braco)
# videos/novos/ guarda só os vídeos feitos a partir de 17/12: o PC do usuário baixa só essa pasta (sparse checkout) para postar.
# Gera também <pasta>-tiktok.mp4 (< 10 MB, H.264 2 passes): é essa versão que a postagem pelo Chrome usa.
# Mostra: duração, se tem áudio, a diferença entre o 1º e o último quadro (loop; bom < ~2,5) e a loudness integrada (meta -20 LUFS).
set -euo pipefail
KIT=$(cd "$(dirname "$0")" && pwd); WORK=${TREINO_WORK:-/tmp/treino_work}; W=$WORK/curto_$1; D=$KIT/../../novos/$2; F=$W/curto_$1.mp4; T=$(mktemp -d)
ffprobe -v error -show_entries format=duration:stream=codec_type -of csv=p=0 "$F" | tr '\n' ' '; echo
ffmpeg -v error -y -ss 0 -i "$F" -frames:v 1 "$T/a.png"; ffmpeg -v error -y -sseof -0.04 -i "$F" -frames:v 1 "$T/b.png"
python3 -c "
from PIL import Image; import numpy as np
a=np.asarray(Image.open('$T/a.png')).astype(float); b=np.asarray(Image.open('$T/b.png')).astype(float); print('loop diff', round(abs(a-b).mean(), 2))"
ffmpeg -nostats -i "$F" -af ebur128 -f null - 2>&1 | grep -A1 "Integrated loudness" | tail -1
mkdir -p "$D/assets"; cp "$F" "$D/$2.mp4"; cp "$W/index.html" "$D/index.html"; cp "$W/assets/curto_$1.js" "$D/assets/curto_$1.js"
bash "$KIT/tiktok.sh" "$F" "$D/$2-tiktok.mp4"   # versão < 10 MB para postar pelo Chrome (ver POSTAGEM.md)
ls -la "$D"
