#!/bin/sh
# Gathers the public site into public/. The voice files are shared with claude-app/.
set -e
rm -rf public && mkdir -p public/voice
cp web/* public/
for f in voice.js voice-worker.js recorder.js ort.js ort.wasm tokens.json tokens-big.json encoder.ort decoder.ort big0.ort big1.ort big2.ort big3.ort big4.ort model-license.txt; do
  cp "claude-app/$f" public/voice/
done
