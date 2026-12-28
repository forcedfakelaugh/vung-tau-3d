import json,urllib.request,pathlib,re
R=pathlib.Path(__file__).resolve().parents[2]
T=next(l.split('=',1)[1].strip().strip('"\'') for l in (R/'.env').read_text().splitlines() if l.startswith('MAPILLARY'))
def get(path):
    q=urllib.request.Request('https://graph.mapillary.com/'+path,headers={'Authorization':'OAuth '+T,'User-Agent':'osm-city-prototype/0.1'})
    try: return json.load(urllib.request.urlopen(q,timeout=40))
    except Exception as e: return {'error':re.sub(re.escape(T),'<token>',str(e))}
if __name__=='__main__':
    print('format ok',bool(re.fullmatch(r'MLY\|\d+\|[0-9a-f]{32}',T)))
    for n,b in [('Quang Trung','107.0735,10.3445,107.0765,10.3475'),('Hạ Long','107.0755,10.3285,107.0785,10.3315')]:
        d=get(f'images?fields=id,captured_at,is_pano&bbox={b}&limit=20').get('data'); print(n,'images',None if d is None else len(d),d and d[0])
    # Tìm khóa trong repo: scripts/mapillary.py check (khóa đi qua stdin, không nằm trong tham số lệnh)
