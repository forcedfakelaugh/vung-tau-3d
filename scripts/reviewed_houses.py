"""Apply reviewed corrections before tile and far-box indices are assigned."""
import math
from shapely.geometry import Polygon

def correct(reviews, ids, buildings, shapes, boxes):
    by_id = {r['id']: r for r in reviews}
    matched = set()
    for i, uid in enumerate(ids):
        if uid not in by_id: continue
        r = by_id[uid]
        b = buildings[i]
        key = ','.join(str(math.floor(10 * sum(q) / len(q) + .5)) for q in (b[2][::2], b[2][1::2]))
        if key != r['key']: continue
        if uid in matched or len(set(r['photos'])) < 2 or not r['seen']:
            raise ValueError(f'Check evidence for {uid}')
        matched.add(uid)
        if 'height' in r: b[0] = r['height']
        if 'ring' in r:
            p = r['ring']
            shape = Polygon(zip(p[::2], p[1::2]))
            if not shape.is_valid or not shape.exterior.is_ccw or not shape.within(Polygon(zip(b[2][::2], b[2][1::2])).buffer(.1)):
                raise ValueError(f'Check setback for {uid}')
            b[2] = p
            shapes[i], boxes[i] = shape, shape.minimum_rotated_rectangle
    if len(matched) != len(reviews): raise ValueError(f'Check house keys: {by_id.keys() - matched}')
