#!/bin/bash
# bash scripts/viec/deploy.sh "message": from a clean main, builds, publishes to Cloudflare Pages, waits until the live files equal the build, then checks the live page.
# Run `npm run check` first; it must say ĐẠT.
cd "$(dirname "$0")/../.." || exit 1; HERE=$PWD/scripts/viec; DATA=${VUNGTAU_DATA:-$PWD-data}; SHA=$(git rev-parse --short HEAD); OUT=$(mktemp -d)/dist || exit 1; UA=osm-city-prototype/0.1
[ "$(git branch --show-current)" = main ] && [ -z "$(git status --porcelain)" ] || { echo "Cần đứng ở main và không còn thay đổi chưa commit"; exit 1; }
set -o pipefail
npx vite build --outDir "$OUT" --emptyOutDir 2>&1 | tail -1 || { echo "Build lỗi, không đưa lên"; exit 1; }
npx --no-install wrangler pages deploy "$OUT" --project-name vungtau --branch main --commit-hash $SHA --commit-message "$1" 2>&1 | tail -1 || { echo "Đưa lên bị lỗi"; exit 1; }
# A file that is not there yet is answered with a web page (404.html), so the type is what counts.
scripts_there() { local f; for f in "$OUT"/assets/*; do case $(curl -s -o /dev/null -w "%{content_type}" -A $UA "https://vungtau.pages.dev/assets/$(basename "$f")") in ""|text/html*) return 1;; esac; done; }
W=$(ls "$OUT"/assets | grep "^index.*js"); ok=0
for i in 1 2 3 4 5 6 7; do sleep 8; L=$(curl -s -A $UA https://vungtau.pages.dev | grep -o "index-[A-Za-z0-9_-]*\.js" | head -1); a=$(curl -s --compressed -A $UA https://vungtau.pages.dev/data/world.json | shasum); b=$(shasum < "$OUT"/data/world.json); [ "$L" = "$W" ] && [ "$a" = "$b" ] && scripts_there && ok=1 && break; done
echo "$SHA live=$ok $L"; [ $ok = 1 ] || { echo "Trang thật chưa khớp bản vừa dựng"; exit 1; }; cd "$DATA" || exit 1; (node $HERE/livephone.mjs https://vungtau.pages.dev 2>&1 | tail -1) & (node $HERE/liveerr.mjs https://vungtau.pages.dev | grep -v '^200 [a-z]*/javascript') & wait
