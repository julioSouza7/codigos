#!/usr/bin/env bash
# Formato CURTO: bash videos/trilha/curto/curto.sh <episódio> [porta]          -> $TREINO_WORK/curto_<ep>/curto_<ep>.mp4
#                bash videos/trilha/curto/curto.sh <episódio> snap "0.5,2,..."  -> só fotos de conferência
# Episódios: barra (o 1º, "quem solta por último") | flexao (telhado, chuva).
set -euo pipefail
KIT=$(cd "$(dirname "$0")" && pwd); TK="$KIT/../treino"; WORK=${TREINO_WORK:-/tmp/treino_work}; EP=${1:-barra}; MODE=${2:-8390}; P=curto_$EP
export TREINO_WORK=$WORK HYPERFRAMES_NO_TELEMETRY=1
mkdir -p "$WORK"; if [ ! -d "$WORK/node_modules/hyperframes" ]; then (cd "$WORK" && { [ -f package.json ] || npm init -y >/dev/null; } && npm i --silent hyperframes@0.9.64 >/dev/null); fi
python3 "$KIT/mk_curto.py" "$EP"
if [ "$MODE" = "snap" ]; then
  (cd "$WORK/$P" && rm -rf snap && npx hyperframes snapshot --at "${3:-0.2,1.2,2.0,3.2,4.0,5.2,6.0,9.0,12.0,13.0,14.5,16.5,17.5,18.4,19.0,20.5,22.0,23.0,24.0,24.9}" --no-end -o snap . >/dev/null 2>&1)
  echo "fotos: $WORK/$P/snap/contact-sheet*.jpg"; exit 0
fi
PORT=$MODE; SFX="$KIT/sfx_$EP.py"; [ -f "$SFX" ] || SFX="$KIT/sfx_curto.py"
(cd "$WORK/$P" && python3 -m http.server "$PORT" >/dev/null 2>&1 &) ; sleep 1.5
NODE_PATH=$(npm root -g) node "$TK/dump_schedule.js" "http://localhost:$PORT/index.html" "$WORK/$P/assets/schedule.json" 2>&1 | grep -v "setting 'main'" || true
pkill -f "http.server $PORT" || true
(cd "$WORK/$P/assets" && python3 "$SFX" schedule.json mix_raw.wav >/dev/null && ffmpeg -v error -y -i mix_raw.wav -af loudnorm=I=-14:TP=-1.5 -ar 48000 music.wav)
(cd "$WORK/$P" && npx hyperframes render --quality looks --fps 30 -o "$P.mp4" > render.log 2>&1)
echo "ok $WORK/$P/$P.mp4 ($(ffprobe -v error -show_entries format=duration -of csv=p=0 "$WORK/$P/$P.mp4") s)"
