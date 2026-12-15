"""Build the compact ODbL geometry layer from two local Overpass responses."""
import json
from pathlib import Path
from hashlib import sha256

# These two chains form Davis Islands in the reviewed extract. Fail on topology change.
CHAINS = [[22319347,22318064,22317417,22319043,23981070,22321115,22321324],[28935981]]
def inside(point, polygon):
    x, y = point
    result = False
    for (a,b),(c,d) in zip(polygon,polygon[1:]):
        if (b>y)!=(d>y) and x < (c-a)*(y-b)/(d-b)+a:
            result=not result
    return result

def points(e):
    return [[p['lon'],p['lat']] for p in e['geometry']]

def assemble(chain,ways):
    shape = []
    for ref in chain:
        path = points(ways[ref])
        if shape and shape[-1] != path[0]:
            raise ValueError(f'Coast broke at {ref}')
        shape.extend(path[1:] if shape else path)
    if shape[0] != shape[-1]:
        raise ValueError('Open coastline')
    return shape

def build(paths):
    ways = {}
    sources = []
    for path in paths:
        raw=path.read_bytes()
        doc=json.loads(raw)
        sources.append(dict(timestamp=doc['osm3s']['timestamp_osm_base'],sha256=sha256(raw).hexdigest()))
        ways.update({e['id']:e for e in doc['elements'] if e['type']=='way'})
    land=[assemble(c,ways) for c in CHAINS]
    buildings,lines,areas = [],[],[]
    for ref,e in sorted(ways.items()):
        t=e['tags']
        p=points(e)
        is_area=p[0]==p[-1] and len(p)>3
        x,y = zip(*p)
        mid=((max(x)+min(x))/2,(max(y)+min(y))/2)
        on_land=any(inside(mid,ring) for ring in land)
        if not on_land and not (t.get('man_made')=='pier' or t.get('highway')):
            continue
        if not on_land and not any(inside(v,r) for r in land for v in p):
            continue
        if t.get('building') and is_area and t['building']!='no':
            levels=t.get('building:levels','')
            height=t.get('height','').rstrip(' m')
            buildings.append(dict(id=ref,p=p,levels=int(levels) if levels.isdigit() else None,
                                  height=float(height) if height.replace('.','',1).isdigit() else None))
        elif t.get('highway') in ('tertiary','secondary','primary','residential','unclassified','living_street','service','pedestrian','footway','cycleway','path') or t.get('man_made')=='pier' or t.get('aeroway') in ('runway','taxiway'):
            kind=t.get('aeroway') or t.get('highway') or 'pier'
            if t.get('area')=='yes' and is_area:
                areas.append(dict(id=ref,p=p,kind=kind))
            elif kind!='runway':
                lines.append(dict(id=ref,p=p,kind=kind))
        elif is_area and t.get('natural')!='coastline' and (t.get('leisure') in ('park','pitch','garden','swimming_pool','playground') or t.get('natural')=='water' or t.get('aeroway')=='apron'):
            areas.append(dict(id=ref,p=p,kind=t.get('leisure') or t.get('natural') or 'apron'))
    return dict(license='© OpenStreetMap contributors, ODbL 1.0',sources=sources,land=land,buildings=buildings,lines=lines,areas=areas)

if __name__=='__main__':
    import sys
    data=build([Path(p) for p in sys.argv[1:]])
    for k in ('land','buildings','lines','areas'):
        print(k,len(data[k]))
    Path('.local/atlas.json').write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n')
