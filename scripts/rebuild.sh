#!/usr/bin/env bash
# Puts everything that is measured or read from photos onto the output of prepare.py: bash scripts/rebuild.sh (half a minute; a second run changes nothing).
# match_places runs twice: heights depend on which house is a hotel, and house fronts on the heights.
set -e -o pipefail
cd "$(dirname "$0")/.."
command -v uv >/dev/null || { echo "Cần uv để chạy bước cây đường phố: https://docs.astral.sh/uv/" >&2; exit 1; }
short() { cut -c1-160; }
node scripts/prepared.mjs  # restore base tiles and append houses_seen.json before matching
node scripts/match_places.mjs | tail -1 | short
node scripts/streets_real.mjs | tail -1
node scripts/fronts_apply.mjs heights
node scripts/match_places.mjs | tail -1 | short
node scripts/fronts_apply.mjs looks
node scripts/logos.mjs        # the boards of the big chains, with their logos
node scripts/crossings.mjs
node scripts/paving.mjs
uv run -q --with numpy --with shapely python scripts/street_trees.py tiles | short
node scripts/far_looks.mjs
node scripts/pack.mjs
node scripts/search_index.mjs  # names for the search, from the signs as they now stand
node scripts/load_map.mjs      # the still map shown while the city loads
node scripts/plain_walls.mjs   # blank sides of landmarks that a rider sees
