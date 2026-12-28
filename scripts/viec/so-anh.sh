#!/bin/bash
# bash scripts/viec/so-anh.sh <street folder> <photo id,photo id,...> <out.jpg>: real photo on the left, the game from the same place and heading on the right.
# The street folder (for example $VUNGTAU_DATA/tuyen/pht) holds photos.json (id, x, z, compass) and img/<id>.jpg. Shows the code of the worktree this file is in. Port $CONG, 5741 if unset.
cd "$(dirname "$0")/../.." || exit 1; CONG=${CONG:-5741}; export VUNGTAU_DATA=${VUNGTAU_DATA:-$(cd .. && pwd)/vung-tau-3d-data}; W=$(mktemp -d); mkdir $W/out
python3 - "$1" "$2" $W <<'P'
import json,math,sys
P={p['id']:p for p in json.load(open(sys.argv[1]+'/photos.json'))};r=[dict(k=f'{n:02d}',x=P[i]['x'],z=P[i]['z'],a=math.radians(P[i]['compass']),p=.06) for n,i in enumerate(sys.argv[2].split(','))]
h=(len(r)+1)//2;json.dump(r[:h],open(sys.argv[3]+'/a.json','w'));json.dump(r[h:],open(sys.argv[3]+'/b.json','w'))
P
lsof -ti :$CONG >/dev/null && { echo "Cổng $CONG đang bận"; exit 1; }
node scripts/viec/server.mjs $CONG $W/cache > $W/v.log 2>&1 & V=$!; trap 'kill $V 2>/dev/null' EXIT; for i in $(seq 40); do grep -q up $W/v.log && break; sleep .3; done; grep -q up $W/v.log || { cat $W/v.log; exit 1; }
node scripts/viec/shots.mjs $CONG $W/a.json $W/out & A=$!; node scripts/viec/shots.mjs $CONG $W/b.json $W/out & B=$!; wait $A $B
uv run -q --with pillow python - "$1" "$2" $W "$3" <<'P'
import sys
from PIL import Image
I=sys.argv[2].split(',');o=Image.new('RGB',(1500,len(I)*560))
for r,i in enumerate(I):
    a=Image.open(f'{sys.argv[1]}/img/{i}.jpg').convert('RGB');a.thumbnail((746,556));o.paste(a,(0,r*560));o.paste(Image.open(f'{sys.argv[3]}/out/{r:02d}.jpg').resize((742,556)),(752,r*560))
o.save(sys.argv[4],quality=86);print(sys.argv[4])
P
