# Part 2 of build_architecture.py (exec'd from it; shares its namespace).
from shapely.geometry import shape, Point
from pyproj import Transformer
TU = Transformer.from_crs(4326, 26917, always_xy=True).transform
BYB = {o['building_id']: o for o in G}
FOL2B = {o['folio']: o['building_id'] for o in G}
num = lambda s: int(re.search(r'\b([23]\d\d)\b', s).group(1)) if s and re.search(r'\b([23]\d\d)\b', s) else None

# ---------- 1938-39 aerial, per building ----------
VAC = {o['building_id']: (o['building_id'] != 'bld-0005') for o in G}
for o in G:
    b = o['building_id']
    if VAC[b]:
        claim(b, 'site_1938_39_aerial', 'Open ground: no building on this parcel in the USDA aerial mosaic flown November 1938 to January 1939', 'verified_primary_fact', [SID['a38']], f'Hillsborough County HC_Aerials1938_WGS, Village crop ({a38}) compared with the City footprint for {o["site"]}.', start='1938-11', end='1939-02', precision='range', notes='Read at about 0.76 m mosaic resolution. The present building therefore post-dates January 1939, consistent with the assessor year built.')
    else:
        claim(b, 'site_1938_39_aerial', 'Building present: a large dark-roofed building occupies the Bay Isle parcel, the only building in the Village blocks', 'verified_primary_fact', [SID['a38']], f'Hillsborough County HC_Aerials1938_WGS, Village crop ({a38}).', start='1938-11', end='1939-02', precision='range', notes='Outline not traced; the mosaic is not for measurement. Its shadow falls on the 234 parcel to the north.')

# ---------- footprint, dimension and assessor claims ----------
for o in G:
    b = o['building_id']; d = HCB[o['folio']]; hb = d['b']; ci = d['ci']
    same = abs(o['fp_area_ft2'] - hb['grossArea']) <= max(3, 0.002 * hb['grossArea'])
    claim(b, 'footprint_area', f"{o['fp_area_m2']} m2 ({o['fp_area_ft2']} ft2), City GIS outline edited {o['fp_lastupdate']}", 'estimate', [SID['fp']], f"City of Tampa BuildingFootprint OBJECTID {o['fp_objectid']}; area computed in UTM 17N.", start=o['fp_lastupdate'], precision='day',
          notes=('Equals the assessor gross area (including canopies) to within 0.2 percent, so the outline was probably drawn from the assessor sketch rather than measured from imagery. ' if same else '') + 'Valid as of the edit date only (ADR-3202).')
    claim(b, 'frontage_along_davis', f"{o['street_span_m']} m ({ft(o['street_span_m'])} ft) along E Davis Blvd; facade edges facing the street total {o['facade_edge_len_m']} m", 'estimate', [SID['fp'], SID['roads']], 'Footprint vertices projected on the merged E Davis Blvd centerline.', start=o['fp_lastupdate'], precision='day', notes='Corner buildings and set-back canopies make the facing-edge length differ from the span.')
    claim(b, 'depth_from_street', f"{o['depth_from_street_m']} m ({ft(o['depth_from_street_m'])} ft)", 'estimate', [SID['fp'], SID['roads']], 'Distance range of footprint vertices from the centerline.', start=o['fp_lastupdate'], precision='day')
    claim(b, 'assessor_building_record', f"HCPA: {hb['type']['description'].strip()}; {hb['stories']:g} stor{'y' if hb['stories'] == 1 else 'ies'}; {hb['units']:g} units; gross {hb['grossArea']} ft2, heated {hb['heatedArea']} ft2; class {', '.join(ci.get('Class', []))}; exterior wall {', '.join(ci.get('Exterior Wall', []))}; roof structure {', '.join(ci.get('Roof Structure', []))}; roof cover {', '.join(ci.get('Roof Cover', []))}", 'unverified_assertion', [SID['hcpa']], f"HCPA ParcelData folio {o['folio']}, retrieved {TODAY}.", start='2026-12', precision='month', notes='Current assessor description. It says nothing about earlier periods.')

# ---------- lidar claims ----------
for o in G:
    b = o['building_id']
    for epoch, HH, sref in [('2007', H7, SID['l07']), ('2025', H25, SID['l25'])]:
        h = HH.get(b)
        if not h: continue
        h7_, h25_ = H7.get(b), H25.get(b)
        epoch_gap = bool(h7_ and h25_ and pub(h7_, '2007') and pub(h25_, '2025') and abs(h7_['roof_p50_m'] - h25_['roof_p50_m']) > 0.5)
        if pub(h, epoch):
            claim(b, f'roof_height_lidar_{epoch}', f"Edge band (parapet or eave) {h['eave_or_parapet_p50_m']} m; roof median {h['roof_p50_m']} m; 98th percentile (ridge, tower or rooftop equipment) {h['ridge_or_max_p98_m']} m above local ground ({ft(h['roof_p50_m'])} ft median)", 'estimate', [sref], f'{epoch} lidar returns inside the City outline; method in datasets/architecture/village-lidar-heights.csv.', start='2025-01' if epoch == '2025' else '2007', precision='month' if epoch == '2025' else 'year', notes=f"Roof form heuristic: {h['roof_form_interpretation']}. Storey estimate from median height: {h['storey_estimate']}. About 0.3-0.5 m expected error." + (' The 2007 and 2025 medians differ by more than 0.5 m; see cfl-3203.' if epoch_gap else ''), cfl=['cfl-3203'] if epoch_gap else None)
        elif epoch == '2007':
            claim(b, 'roof_height_lidar_2007', 'Not resolved: too few elevated returns inside the current outline in the 2007 point cloud', 'unknown', [sref], 'Inside elevated share below 0.7.', notes=f"inside_elevated_share={h.get('inside_elevated_share')}. Could be a data gap, a low or dark roof, or an outline that differs from 2007.")

# ---------- storeys: assessor vs lidar ----------
STOREY_CHECK = []
for o in G:
    b = o['building_id']; hs = HCB[o['folio']]['b']['stories']
    h = H25.get(b) if LIDAR25_OK and pub(H25.get(b, {}), '2025') else None
    if h:
        ls = h['storey_estimate']; agree = (ls == '1' and hs == 1) or (ls == '2' and hs == 2)
        STOREY_CHECK.append((b, o['site'], hs, ls, h['roof_p50_m'], h['ridge_or_max_p98_m'], agree))
        if agree:
            claim(b, 'storeys_current', f'{int(hs)}', 'corroborated_fact', [SID['hcpa'], SID['l25']], 'HCPA stories and the 2025 lidar median roof height agree.', start='2025-01', precision='month')
json.dump(STOREY_CHECK, open(WORK / 'storey_check.json', 'w'))

# ---------- earlier buildings on the gas station lots ----------
OCC = {x['id']: x for x in CAT['occupancies']}
for b, occs, txt in [('bld-0030', ['occ-0093', 'occ-0089'], 'A service station stood on the 302 lot before the present 1995 convenience store: a Phillips 66 recalled for the mid-1950s and a Standard station photographed about 1965. That earlier station building was removed before the present building; its form and removal date are unknown.'),
                     ('bld-0032', ['occ-0090'], 'A Shell service station is recalled on the 311 lot about 1972, before the present 1996 7-Eleven. The earlier building, its form and its removal date are unknown.')]:
    refs = sorted({r for oc in occs for r in OCC[oc]['source_refs']})
    claim(b, 'earlier_building_on_lot', txt, 'interpretation', refs + [SID['hcpa']], f"Occupancies {', '.join(occs)} with the HCPA year built for the present building.", notes='The present building record (assessor year built) is a replacement structure. Model the earlier station as a separate building once evidence for its form exists.')

# ---------- units ----------
UNIT_ADDR = {}
unit_rows = []
fpU = {o['building_id']: shape(o['geom_fp']) for o in G}
from shapely import ops as _ops
fpUm = {b: _ops.transform(TU, g) for b, g in fpU.items()}
from shapely.geometry import LineString
dav = _ops.transform(TU, shape(json.load(open(WORK / 'davis_centerline.json'))))
for a in apts:
    if a['point_type'] not in ('Location',): continue
    b = FOL2B.get(a['folio'])
    pt = _ops.transform(TU, Point(a['lon'], a['lat']))
    if not b:
        near = min(fpUm, key=lambda k: fpUm[k].distance(pt))
        if fpUm[near].distance(pt) <= 3: b = near
    a['building_ref'] = b or ''; a['inside_footprint'] = bool(b and fpUm[b].buffer(0.5).contains(pt)); a['station'] = round(dav.project(pt), 1)
    if b and (a['inside_footprint'] or a['number'] == num(BYB[b]['site'])): unit_rows.append(a)
    elif b: a['excluded_reason'] = 'point outside the building footprint (for 334: planned condominium addresses on the 340 folio)'
EXISTING_UNIT = {('bld-0031', 'A'): 'unt-0003', ('bld-0031', 'B'): 'unt-0004', ('bld-0031', 'E'): 'unt-0005', ('bld-0005', '236'): 'unt-0007', ('bld-0005', '238'): 'unt-0001'}
by_b = {}
for a in unit_rows: by_b.setdefault(a['building_ref'], []).append(a)
EXTRA = {'bld-0023': [dict(full_address='216 E Davis Blvd', number=216, unit='', status='not in City address points', station=None, lon=None, lat=None, placement='', inside_footprint=False)], 'bld-0020': [dict(full_address='209 E Davis Blvd', number=209, unit='', status='Retired in City points; still used by businesses (DBPR to 2026)', station=None, lon=None, lat=None, placement='', inside_footprint=False)]}
ucols = ['unit_ref', 'building_ref', 'address', 'address_status_city', 'point_inside_footprint', 'street_station_m', 'frontage_estimate_m', 'frontage_estimate_ft', 'frontage_method', 'frontage_evidence_class', 'door_location', 'existing_or_new', 'linked_occupancies']
UROWS = []
for b, lst in sorted(by_b.items()):
    o = BYB[b]; g = fpUm[b]
    sts = [dav.project(Point(c)) for c in g.exterior.coords]; s0, s1 = min(sts), max(sts)
    lst = sorted(lst, key=lambda a: a['station'])
    cur = [a for a in lst if a['status'] == 'Current' and not (a['unit'] in ('1/2',) or re.fullmatch(r'\d+A', a['full_address'].split()[-1] if a['full_address'] else ''))]
    main = [a for a in cur if not a['full_address'].split()[-1].endswith('A') or a['unit'] in ('A', 'B', 'C', 'D', 'E')]
    fr = {}
    if len(main) >= 2:
        stv = [a['station'] for a in main]
        bounds = [s0] + [(stv[i] + stv[i + 1]) / 2 for i in range(len(stv) - 1)] + [s1]
        for i, a in enumerate(main): fr[a['full_address']] = round(bounds[i + 1] - bounds[i], 1)
    elif len(main) == 1: fr[main[0]['full_address']] = round(s1 - s0, 1)
    for a in lst + EXTRA.get(b, []):
        key = a['unit'] if b == 'bld-0031' else (str(a['number']) if b == 'bld-0005' else None)
        uid = EXISTING_UNIT.get((b, key)) if key else None
        new = uid is None
        if new: uid = nunt()
        fw = fr.get(a['full_address']) if b != 'bld-0005' else None
        meth = ('Single address: whole facade span along the street.' if len(main) == 1 else 'Facade span split at midpoints between consecutive City address points projected on the street line.') if fw is not None else ''
        row = dict(unit_ref=uid, building_ref=b, address=a['full_address'], address_status_city=a['status'], point_inside_footprint=a['inside_footprint'], street_station_m=a['station'], frontage_estimate_m=fw if fw is not None else '', frontage_estimate_ft=ft(fw) if fw is not None else '', frontage_method=meth, frontage_evidence_class='estimate' if fw is not None else 'unknown', door_location='unknown: not read from imagery in this batch', existing_or_new='new' if new else 'existing', linked_occupancies='')
        UROWS.append(row); UNIT_ADDR[(b, a['full_address'])] = uid
        if new:
            units.append(dict(id=uid, building_ref=b, label=f"{a['full_address']} storefront or suite", floor=None, addresses=[{'address': a['full_address'], 'as_of': TODAY, 'source_ref': SID['addr'] if a['status'] == 'Current' else ('src-0193' if a['number'] == 216 else 'src-0209'), 'city_status': a['status']}], unit_count=1, boundaries_known=False, source_refs=[SID['addr']], notes=(f'Frontage estimate {fw} m ({ft(fw)} ft); {meth} ' if fw is not None else 'No frontage estimate. ') + 'Door position unknown. Address from the current City address layer; older numbering may differ (retired points 207, 209, 213, 301, 312, 315, 329 exist).'))
# 216 source: the occupancy that names 216
src216 = OCC['occ-0057']['source_refs'][0]; src209 = OCC['occ-0047']['source_refs'][0]
for u in units:
    for ad in u['addresses']:
        if ad.get('source_ref') == 'src-0193': ad['source_ref'] = src216; u['source_refs'] = [src216]
        if ad.get('source_ref') == 'src-0209': ad['source_ref'] = src209; u['source_refs'] = [SID['addr'], src209]
json.dump(UROWS, open(WORK / 'unit_rows.json', 'w'), indent=1)

# ---------- link occupancies ----------
links = []
occ_changed = []
for x in CAT['occupancies']:
    b = x['building_ref']
    if b not in BYB: continue
    adr = x.get('address_as_recorded') or ''
    n = num(adr)
    cands = [k for k in UNIT_ADDR if k[0] == b and num(k[1]) == n]
    m_unit = re.search(r'(?:STE|Ste|#|Unit|-)\s*([A-E])\b', adr) or re.search(r'304([A-E])\b', adr)
    if m_unit: cands = [k for k in cands if k[1].endswith(' ' + m_unit.group(1))] or cands
    plain = [k for k in cands if k[1] == f'{n} E Davis Blvd']
    if len(cands) > 1 and plain: cands = plain
    first = x.get('first_observed') or ''
    status, uid = '', ''
    if len(cands) == 1:
        uid = UNIT_ADDR[cands[0]]
        if x.get('unit_ref'):
            status = 'already linked' if x['unit_ref'] == uid else f"already linked to {x['unit_ref']}; address points to {uid}"
        elif first and first[:4] >= '2000' and x['evidence_class'] != 'community_recollection':
            x['unit_ref'] = uid; status = 'linked (unit_ref set)'; occ_changed.append(x['id'])
        else:
            status = 'candidate only: before 2000, undated or recollection; numbering may have changed'
    elif len(cands) == 0:
        status = 'no matching unit address in this building' + (' (236 point lies in the Bay Isle footprint, cfl-3201)' if n == 236 else '')
    else:
        status = 'ambiguous: ' + ', '.join(UNIT_ADDR[c] for c in cands)
    links.append(dict(occupancy_ref=x['id'], business_ref=x['business_ref'], building_ref=b, address_as_recorded=adr, first_observed=first, last_observed=x.get('last_observed') or '', unit_ref=uid, link_status=status, evidence_class='interpretation' if uid else 'unknown', method='Address number (and suite letter) matched to a City address point inside the same building.'))
for r in UROWS: r['linked_occupancies'] = ';'.join(l['occupancy_ref'] for l in links if l['unit_ref'] == r['unit_ref'] and l['link_status'].startswith(('linked', 'already linked')))
with open(DS / 'village-units-frontage.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=ucols); w.writeheader(); w.writerows(UROWS)
with open(DS / 'unit-occupancy-crosswalk.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(links[0].keys())); w.writeheader(); w.writerows(links)
_orig = open(ROOT / 'catalog' / 'occupancies.json').read()
with open(ROOT / 'catalog' / 'occupancies.json', 'w') as _f:
    _f.write(json.dumps(CAT['occupancies'], indent=2, ensure_ascii=('\\u' in _orig)) + ('\n' if _orig.endswith('\n') else ''))

exec(open(Path(__file__).with_name('build_architecture_part3.py')).read())
