"""Build the compact ODbL geometry layer from two local Overpass responses.

  python3 scripts/extract.py .local/osm.json .local/detail.json

Writes .local/atlas.json, the layer the map draws in every year, and .local/atlas-features.json,
the same extract with the tags that say how a thing looks, moves or is used. The first holds what
it has always held: `asked` leaves out what base.overpass and detail.overpass did not use to ask
for, so that a new extract does not change the earlier years. Needs nothing but Python.

scripts/scene/features.py uses `features` from here, so the two agree on what is kept.
"""
import json
from pathlib import Path
from hashlib import sha256

# These two chains form Davis Islands in the reviewed extract. Fail on topology change.
CHAINS = [[22319347,22318064,22317417,22319043,23981070,22321115,22321324],[28935981]]
# The one box pools were asked for in, south, west, north and east: the Roy Jenkins Pool.
POOLS = (27.929,-82.455,27.9296,-82.4544)
# The tags that say what a thing is. An element with none of them is left out.
MAIN = ('building:part','aeroway','building','highway','barrier','leisure','natural','man_made','amenity','landuse','golf','playground','tourism')
# The tags that say how it looks, moves or is used. Addresses, telephone numbers, operators,
# opening hours, survey notes and the names of businesses are dropped.
KEEP = {*MAIN,
    'bridge','bridge:structure','layer','level','tunnel','covered','location','indoor','area','area:highway','junction','service','footway','cycleway',
    'oneway','oneway:bicycle','lanes','turn:lanes','width','length','depth','height','min_height','maxheight','maxspeed','incline','surface','smoothness','lane_markings',
    'crossing','kerb','tactile_paving','traffic_calming','traffic_sign','direction','sidewalk','foot','bicycle','horse','access','motor_vehicle','boat','lit',
    'sport','hoops','fence_type','wall','material','colour','parking','parking_space','capacity','bicycle_parking','fee','supervised','backrest','seats','bench','bin','shelter','shelter_type',
    'outdoor_seating','drive_through','wetland','water','salt','tidal','intermittent','leaf_type','species','genus','diameter_crown','floating','mooring','harbour','swimming_pool',
    'crane:type','tower:type','tower:construction','waste','board_type','information','artwork_type','emergency'}
PREFIXES = ('building:','roof:','sidewalk:','cycleway:','parking:','lanes:','turn:lanes:','crossing:','playground:')
# Whose name is a public place's. A street's always is.
PUBLIC = {'leisure':('park','marina','dog_park','playground','garden','pitch','sports_centre','common','slipway'),
    'amenity':('hospital','library','fire_station','police','post_office','school','college','community_centre','parking','parking_entrance'),
    'aeroway':('aerodrome','apron','terminal','runway','taxiway'),
    'natural':('beach','water','wetland'),'man_made':('bridge','pier','breakwater')}
KINDS = {
    'aeroway':{k:k for k in ('runway','taxiway','apron','hangar','terminal')},
    'building':{'hangar':'hangar'},
    'highway':{**{k:'path' for k in ('footway','path','cycleway','pedestrian','bridleway')},'steps':'steps','crossing':'crossing','street_lamp':'lamp',
        **{k:'furniture' for k in ('stop','give_way','bus_stop','traffic_signals')},**{k:'other' for k in ('turning_circle','passing_place')}},
    'leisure':{'pitch':'pitch','playground':'playground','dog_park':'dog-park','swimming_pool':'pool','slipway':'slipway','park':'park','common':'park','garden':'garden',
        **{k:'furniture' for k in ('picnic_table','fitness_station','firepit')}},
    'natural':{'beach':'beach','sand':'beach','wetland':'wetland','water':'water','tree':'tree','tree_row':'tree-row','grassland':'grass'},
    'man_made':{'pier':'pier','breakwater':'breakwater','groyne':'breakwater'},
    'amenity':{'parking':'parking','parking_space':'parking','bench':'bench',
        **{k:'furniture' for k in ('waste_basket','drinking_water','bicycle_parking','bicycle_repair_station','fountain','shelter','bbq','post_box','vending_machine')}},
    'landuse':{'grass':'grass','recreation_ground':'grass','village_green':'grass'},
    'tourism':{'artwork':'furniture','information':'furniture','picnic_site':'furniture'}}
# Left out whole: blocks of land by use, which nothing is drawn from, and cameras.
SKIP = {'landuse':('residential','commercial','retail','industrial','railway','construction'),'man_made':('surveillance',),'natural':('bay','strait'),'tourism':('hotel','apartment')}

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

def asked(t,p):
    """Whether the atlas has always asked for an area: every playground and every pool but those
    of the Roy Jenkins Pool were never requested, and only `features` holds them."""
    south,west,north,east = POOLS
    if t.get('leisure')=='swimming_pool':
        return any(west<=x<=east and south<=y<=north for x,y in p)
    return t.get('leisure')!='playground'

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
        elif is_area and t.get('natural')!='coastline' and asked(t,p) and (t.get('leisure') in ('park','pitch','garden','swimming_pool','playground') or t.get('natural')=='water' or t.get('aeroway')=='apron'):
            areas.append(dict(id=ref,p=p,kind=t.get('leisure') or t.get('natural') or 'apron'))
    return dict(license='© OpenStreetMap contributors, ODbL 1.0',sources=sources,land=land,buildings=buildings,lines=lines,areas=areas)

def kept(t):
    """The tags worth keeping, in alphabetical order. A name stays only on a street or a public
    place, and a reference number only on a runway or taxiway, whose signs carry it."""
    out={k:v for k,v in t.items() if k in KEEP or k.startswith(PREFIXES)}
    if 'name' in t and ('highway' in t or any(t.get(k) in v for k,v in PUBLIC.items())):
        out['name']=t['name']
    if 'ref' in t and 'aeroway' in t:
        out['ref']=t['ref']
    return dict(sorted(out.items()))

def kind_of(t):
    """What a thing is, in the words of the scene's own format, or None where it is nothing to draw."""
    for key in MAIN:
        value=t.get(key)
        if value is None or value=='no' or value in SKIP.get(key,()):
            continue
        if key=='building:part':
            return 'building-part'
        if key=='barrier':
            return 'barrier'
        if key=='highway' and t.get('footway')=='crossing':
            return 'crossing'
        if key=='highway' and t.get('service')=='parking_aisle':
            return 'parking-aisle'
        return KINDS.get(key,{}).get(value,'road' if key=='highway' else 'other')
    return None

def is_ring(t,p):
    """A closed way is an area unless it is something that runs round: a wall, a street, a coast."""
    if len(p)<4 or p[0]!=p[-1]:
        return False
    if t.get('area')=='yes':
        return True
    return not (t.get('barrier') or t.get('highway') or t.get('natural')=='coastline' or t.get('aeroway')=='taxiway' or t.get('area')=='no')

def rings(paths):
    """Join the member ways of one role end to end into closed rings, whichever way each runs."""
    left,done = [list(p) for p in paths if len(p)>1],[]
    while left:
        ring=left.pop(0)
        while ring[0]!=ring[-1]:
            for i,p in enumerate(left):
                if ring[-1] in (p[0],p[-1]):
                    ring+=(p if p[0]==ring[-1] else p[::-1])[1:]
                    left.pop(i)
                    break
            else:
                break
        if ring[0]==ring[-1] and len(ring)>3:
            done.append(ring)
    return done

def features(elements):
    """Every mapped thing with a kind, once, with the tags `kept` keeps. `elements` are nodes, ways
    with their `geometry` and relations, as Overpass gives them with `out meta geom`. A relation of
    several separate outlines becomes one record an outline, each with the holes that lie in it."""
    ways={e['id']:e for e in elements if e['type']=='way' and e.get('geometry')}
    out=[]
    def add(ref,e,shape,at,holes=()):
        t=e.get('tags',{})
        kind=kind_of(t)
        if kind:
            out.append({'id':ref,'kind':kind,'shape':shape,'at':at,**({'holes':list(holes)} if holes else {}),'tags':kept(t),'date':e.get('timestamp','')[:10]})
    for e in sorted(elements,key=lambda e:(('node','way','relation').index(e['type']),e['id'])):
        t=e.get('tags',{})
        ref=f"{e['type']}/{e['id']}"
        if e['type']=='node':
            add(ref,e,'point',[e['lon'],e['lat']])
        elif e['type']=='way' and e['id'] in ways:
            p=points(e)
            add(ref,e,'area' if is_ring(t,p) else 'line',p)
        elif e['type']=='relation' and t.get('type')=='multipolygon':
            parts={'outer':[],'inner':[]}
            for m in e['members']:
                source=m if m.get('geometry') else ways.get(m['ref'])
                if m['type']=='way' and source:
                    parts['inner' if m.get('role')=='inner' else 'outer'].append((m['ref'],points(source)))
            outer=rings([p for _,p in parts['outer']])
            inner=rings([p for _,p in parts['inner']])
            for ring in outer:
                first=min((r for r,p in parts['outer'] if p[0] in ring and p[1] in ring),default=e['id'])
                add(ref if len(outer)==1 else f'{ref}/{first}',e,'area',ring,[h for h in inner if inside(h[0],ring)])
    return out

if __name__=='__main__':
    import sys
    paths=[Path(p) for p in sys.argv[1:]]
    data=build(paths)
    for k in ('land','buildings','lines','areas'):
        print(k,len(data[k]))
    Path('.local/atlas.json').write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n')
    merged={(e['type'],e['id']):e for p in paths for e in json.loads(p.read_bytes())['elements']}
    things=features(list(merged.values()))
    print('features',len(things))
    Path('.local/atlas-features.json').write_text(json.dumps(dict(license=data['license'],sources=data['sources'],features=things),separators=(',',':'),ensure_ascii=False)+'\n')
