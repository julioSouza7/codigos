#!/usr/bin/env bash
# Formato CURTO: bash videos/trilha/curto/curto.sh [rodada] [porta]  -> $TREINO_WORK/curto_barra/curto_barra.mp4
set -euo pipefail
KIT=$(cd "$(dirname "$0")" && pwd); TK="$KIT/../treino"; WORK=${TREINO_WORK:-/tmp/treino_work}; RD=${1:-1}; PORT=${2:-8390}; P=curto_barra
export TREINO_WORK=$WORK HYPERFRAMES_NO_TELEMETRY=1
mkdir -p "$WORK"; if [ ! -d "$WORK/node_modules/hyperframes" ]; then (cd "$WORK" && { [ -f package.json ] || npm init -y >/dev/null; } && npm i --silent hyperframes@0.9.64 >/dev/null); fi
python3 "$KIT/mk_curto.py" "$RD"
(cd "$WORK/$P" && python3 -m http.server "$PORT" >/dev/null 2>&1 &) ; sleep 1.5
NODE_PATH=$(npm root -g) node "$TK/dump_schedule.js" "http://localhost:$PORT/index.html" "$WORK/$P/assets/schedule.json" 2>&1 | grep -v "setting 'main'" || true
pkill -f "http.server $PORT" || true
(cd "$WORK/$P/assets" && python3 "$KIT/sfx_curto.py" schedule.json mix_raw.wav >/dev/null && ffmpeg -v error -y -i mix_raw.wav -af loudnorm=I=-14:TP=-1.5 -ar 48000 music.wav)
(cd "$WORK/$P" && npx hyperframes render --quality looks --fps 30 -o "$P.mp4" > render.log 2>&1)
echo "ok $WORK/$P/$P.mp4 ($(ffprobe -v error -show_entries format=duration -of csv=p=0 "$WORK/$P/$P.mp4") s)"
