#!/bin/sh
# Gathers one edition of the site into public/: "sh build.sh" for work, "sh build.sh life" for personal,
# "sh build.sh recipes" for the recipe app, "sh build.sh trivia", "sh build.sh towkay" and "sh build.sh shophouse" for the games.
# The personal edition is web/ with the files in life/ on top. The voice files are shared with claude-app/.
set -e
rm -rf public && mkdir -p public
if [ "$1" = recipes ] || [ "$1" = trivia ] || [ "$1" = towkay ] || [ "$1" = shophouse ]; then
  cp "$1"/* web/supabase.js public/
  # Shophouse's page and server share the rules, and Towkay's share the board
  [ "$1" != shophouse ] || { rm public/supabase.js; cp supabase/functions/shophouse/game.js supabase/functions/shophouse/world.js public/; }
  [ "$1" != towkay ] || sed "s/^export //" supabase/functions/towkay/board.js > public/board.js
else
  cp web/* public/
fi
if [ "$1" = life ]; then
  cp life/* public/ && rm public/page.sed
  sed -f life/page.sed web/index.html > public/index.html
fi
# A version mark from the files' contents: the page compares it with version.txt to notice an update.
V=$(cat public/* | sha1sum | cut -c1-7)
echo "$V" > public/version.txt
sed -i "s/name=\"version\" content=\"dev\"/name=\"version\" content=\"$V\"/; s/<script src=\"\([a-z]*\)\.js\">/<script src=\"\1.js?v=$V\">/; s/href=\"\(life\|style\)\.css\"/href=\"\1.css?v=$V\"/" public/index.html
# Shophouse also shows when it was built
[ "$1" != shophouse ] || sed -i "s/name=\"built\" content=\"0\"/name=\"built\" content=\"$(date +%s)\"/" public/index.html
{ [ "$1" = recipes ] || [ "$1" = trivia ] || [ "$1" = towkay ] || [ "$1" = shophouse ]; } && exit 0
mkdir public/voice
for f in voice.js voice-worker.js recorder.js ort.js ort.wasm tokens.json tokens-big.json encoder.ort decoder.ort big0.ort big1.ort big2.ort big3.ort big4.ort model-license.txt; do
  cp "claude-app/$f" public/voice/
done
