#!/bin/sh
# Gathers the public site into public/. The voice files are shared with claude-app/.
set -e
rm -rf public && mkdir -p public/voice
cp web/* public/
for f in voice.js voice-worker.js recorder.js ort.js ort.wasm tokens.json tokens-big.json encoder.ort decoder.ort big0.ort big1.ort big2.ort big3.ort big4.ort model-license.txt; do
  cp "claude-app/$f" public/voice/
done
# A version mark from the files' contents: the page compares it with version.txt to notice an update.
V=$(cat web/* | sha1sum | cut -c1-7)
echo "$V" > public/version.txt
sed -i "s/name=\"version\" content=\"dev\"/name=\"version\" content=\"$V\"/; s/<script src=\"\([a-z]*\)\.js\">/<script src=\"\1.js?v=$V\">/" public/index.html
