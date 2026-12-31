#!/bin/sh
# Gathers one edition of the site into public/: "sh build.sh" for work, "sh build.sh life" for personal.
# The personal edition is web/ with the files in life/ on top. The voice files are shared with claude-app/.
set -e
rm -rf public && mkdir -p public
cp web/* public/
if [ "$1" = life ]; then
  cp life/* public/ && rm public/page.sed
  sed -f life/page.sed web/index.html > public/index.html
fi
# A version mark from the files' contents: the page compares it with version.txt to notice an update.
V=$(cat public/* | sha1sum | cut -c1-7)
echo "$V" > public/version.txt
sed -i "s/name=\"version\" content=\"dev\"/name=\"version\" content=\"$V\"/; s/<script src=\"\([a-z]*\)\.js\">/<script src=\"\1.js?v=$V\">/; s/href=\"life\.css\"/href=\"life.css?v=$V\"/" public/index.html
mkdir public/voice
for f in voice.js voice-worker.js recorder.js ort.js ort.wasm tokens.json tokens-big.json encoder.ort decoder.ort big0.ort big1.ort big2.ort big3.ort big4.ort model-license.txt; do
  cp "claude-app/$f" public/voice/
done
