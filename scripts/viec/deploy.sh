#!/bin/bash
# bash scripts/viec/deploy.sh "message": from a clean main, builds, publishes to Cloudflare Pages, waits until the live files equal the build, then checks the live page.
# Run `npm run check` first; it must say ĐẠT.
cd "$(dirname "$0")/../.." || exit 1; HERE=$PWD/scripts/viec; DATA=${VUNGTAU_DATA:-$PWD-data}; SHA=$(git rev-parse --short HEAD); OUT=$(mktemp -d)/dist || exit 1; UA=osm-city-prototype/0.1
[ "$(git branch --show-current)" = main ] && [ -z "$(git status --porcelain)" ] || { echo "Cần đứng ở main và không còn thay đổi chưa commit"; exit 1; }
set -o pipefail
npx vite build --outDir "$OUT" --emptyOutDir 2>&1 | tail -1 || { echo "Build lỗi, không đưa lên"; exit 1; }
npx --no-install wrangler pages deploy "$OUT" --project-name vungtau --branch main --commit-hash $SHA --commit-message "$1" 2>&1 | tail -1 || { echo "Đưa lên bị lỗi"; exit 1; }
# A file that is not there yet is answered with a web page (404.html), so both the code and the type count.
scripts_there() { local f; for f in "$OUT"/assets/*; do case $(curl -s -o /dev/null -w "%{http_code} %{content_type}" -A $UA "$1/assets/$(basename "$f")") in "200 text/html"*) return 1;; "200 "?*) ;; *) return 1;; esac; done; }
W=$(ls "$OUT"/assets | grep "^index.*js"); WANT=$(shasum < "$OUT"/data/world.json)
matches() {
  local i L=; for i in 1 2 3 4 5 6 7; do sleep 8; L=$(curl -s -A $UA "$1" | grep -o "index-[A-Za-z0-9_-]*\.js" | head -1); [ "$L" = "$W" ] && [ "$(curl -s --compressed -A $UA "$1/data/world.json" | shasum)" = "$WANT" ] && scripts_there "$1" && { echo "$SHA live=1 $1 $L"; return 0; }; done
  echo "$SHA live=0 $1 $L"; return 1
}
# The two addresses keep files apart from each other, so each is checked.
matches https://vungtau.pages.dev & A=$!; matches https://vungtau.app & B=$!; bad=0; wait $A || bad=1; wait $B || bad=1; [ $bad = 0 ] || { echo "Trang thật chưa khớp bản vừa dựng"; exit 1; }
[ "$(curl -s -o /dev/null -w "%{http_code}" -A $UA "https://vungtau.app/assets/khong-co-$SHA.js")" = 404 ] || { echo "Tệp thiếu không trả 404"; bad=1; }
cd "$DATA" || exit 1
node $HERE/livephone.mjs https://vungtau.app 2>&1 | tail -1 & A=$!; node $HERE/liveerr.mjs https://vungtau.app & B=$!; wait $A || bad=1; wait $B || bad=1
[ $bad = 0 ] || { echo "Trang thật có lỗi, xem ở trên"; exit 1; }
