# Part 3 of build_architecture.py: conflicts claims, events, building states, readiness, photo gaps, timeline, catalog files.
A_ALL = {a['id']: a for a in CAT['assets'] + assets}
# conflict claims
a236 = next(a for a in apts if a['full_address'] == '236 E Davis Blvd')
claim('bld-0005', 'address_point_236', 'The City address point for 236 E Davis Blvd (folio 196126, the Bay Isle parcel) lies inside the Bay Isle Building footprint', 'verified_primary_fact', [SID['addr'], SID['fp']], f"City AddressPointsInfo 236 E Davis Blvd at {a236['lat']},{a236['lon']}, tested against BuildingFootprint OBJECTID {BYB['bld-0005']['fp_objectid']}.", start=TODAY, precision='day', cfl=['cfl-3201'], notes='The catalog places the 236 occupancies (Crafts Galore 1973, Yeoman\'s Road, Iron Mike\'s, Oggi) in bld-0029, the 234 parcel. See cfl-3201.')
for b, cy in [('bld-0022', 1976), ('bld-0024', 1989)]:
    o = BYB[b]
    claim(b, 'year_built_city_footprint_field', f"City footprint YEAR_BUILT {cy}; HCPA actual year built {HCB[o['folio']]['b']['yearBuilt']}", 'unverified_assertion', [SID['fp'], SID['hcpa']], f"City OBJECTID {o['fp_objectid']} attribute YEAR_BUILT versus HCPA ParcelData.", cfl=['cfl-3202'], notes='Neither value is verified against permits or photos.')

# ---------- events from permits ----------
PHYS = {'facade or exterior', 'addition or site work', 'demolition (partial)', 'demolition', 'roof', 'storm repair', 'sign'}
EVT_BY_PERMIT = {}
for p in PERMITS:
    if p['category'] not in PHYS: continue
    eid = nevt(); EVT_BY_PERMIT[id(p)] = eid
    events.append(dict(id=eid, title=f"{p['site_address']}: permit for {p['category']}: {p['description'].title()[:90]}", start=p['issue_date'], end=None, precision='day', source_refs=[SID['hcpa']], building_refs=[p['building_ref']], event_type='building_change_permit', notes=f"Permit issue date ({p['permit_number']}, est. value {p['est_value'] or 'not given'}). Completion and inspection dates are not in this source; Accela holds them (browser)."))

# ---------- photos per building ----------
PHOTO = {o['building_id']: set() for o in G}
for r in csv.DictReader(open(ROOT / 'archive' / 'village-by-building.csv')):
    if r['building_id'] in PHOTO:
        for a in r['photo_assets'].split(';'):
            if a.strip() in A_ALL: PHOTO[r['building_id']].add(a.strip())
PHOTO['bld-0005'] |= {'ast-0037', 'ast-0038', 'ast-0039', 'ast-0040', 'ast-0041'}
num2b = {}
for a in apts:
    b = FOL2B.get(a['folio'])
    if b: num2b[a['number']] = b
SVROWS = []  # (building, angle, pano, month, asset)
for r in SV:
    if r.get('pano_id'): SVROWS.append((r['building_id'], r['angle'], r['pano_id'], r['capture_date'], pano_asset.get(r['pano_id']) or new_pano.get(r['pano_id'])))
for r in csv.DictReader(open(ROOT / 'datasets' / 'streetview' / 'streetview-pano-index-2026-12-15.csv')):
    n = num(r['query']); b = num2b.get(n)
    if b and 'Davis Blvd' in r['query']: SVROWS.append((b, 'front (address query, batch 3)', r['pano_id'], r['capture_month'], pano_asset.get(r['pano_id'], '')))
PER = [('P1', '1926 to 1941 (creation, Depression, 1938-39 aerial)', '1926', '1942'), ('P2', '1946 to 1969 (postwar build-out)', '1942', '1970'), ('P3', '1970 to 1999', '1970', '2000'), ('P4', '2000 to Sep 2024 (before Hurricane Helene)', '2000', '2024-09-26'), ('P5', 'Oct 2024 to 2026 (after Helene and Milton)', '2024-09-26', '2027')]
def inper(d, p):
    if not d: return False
    d = str(d)[:10]
    return d >= p[2] and d < p[3]
def adate(a): return (A_ALL[a].get('date_as_cataloged') or '')[:10]

# ---------- building states and readiness ----------
def att(value, ev, refs, method=None, unit=None, assets_=None, observed=None):
    d = dict(value=value, evidence_class=ev, confidence=CONF[ev], source_refs=refs)
    if unit: d['unit'] = unit
    if method: d['method'] = method
    if assets_: d['asset_refs'] = assets_
    if observed: d['observed'] = observed
    return d
UNK = lambda why='No dated evidence for this period. Do not copy the present.': att('unknown', 'unknown', [], method=why)
RROWS = []
YB = {o['building_id']: int(HCB[o['folio']]['b']['yearBuilt']) for o in G}
for o in sorted(G, key=lambda o: o['street_station_m']):
    b = o['building_id']; d = HCB[o['folio']]; hb = d['b']; ci = d['ci']; h7 = H7.get(b, {}); h25 = H25.get(b, {})
    p7, p25 = pub(h7, '2007') if h7 else False, (pub(h25, '2025') if h25 else False)
    sv_b = [r for r in SVROWS if r[0] == b]
    # state: 1938-39
    states.append(dict(id=nbst(), building_ref=b, label='Site in the 1938-39 aerial: ' + ('Bay Isle Building standing' if not VAC[b] else 'open ground, no building'), period_code='P1', valid_from='1938-11', valid_to='1939-02', validity_basis='Flight window of the USDA photography (November 1938 to January 1939).', observed_first='1938-11', observed_last='1939-01',
                       existence=att('present' if not VAC[b] else 'absent', 'verified_primary_fact', [SID['a38']], assets_=[a38]),
                       attributes={'footprint': att('present, outline not traced (mosaic not for measurement)', 'interpretation', [SID['a38']], assets_=[a38]) if not VAC[b] else att('none', 'verified_primary_fact', [SID['a38']])}, carry_rule='Observation only. Says nothing about other years.'))
    # early form
    if b == 'bld-0005':
        states.append(dict(id=nbst(), building_ref=b, label='Bay Isle Building as built (1926) and through the Burgert views', period_code='P1', valid_from='1926-04', valid_to=None, validity_basis='NRHP: begun August 1925, ready April 1926 (src-0012); end of this state unknown.', validity_precision='month', observed_first='1926-01-13', observed_last='1952-02-28',
                           existence=att('present', 'corroborated_fact', ['src-0012', SID['a38']]),
                           attributes={'storeys': att('2', 'corroborated_fact', ['src-0012'], assets_=['ast-0038'], method='NRHP form and the 16 Jun 1926 Burgert photograph (two-story, arcade).'),
                                       'ground_floor_units': att('6 under the arcade', 'unverified_assertion', ['src-0012']),
                                       'facade': att('Mediterranean Revival, stucco, arcade (Burgert 1926, 1935 and 1952 photographs)', 'verified_primary_fact', ['src-0012'], assets_=['ast-0038', 'ast-0039', 'ast-0040', 'ast-0041'], method='Photographs catalogued in batch 2; facade elements not yet measured.'),
                                       'footprint': att('unknown: the 1926 outline has not been traced; the present City outline may include later canopies', 'unknown', []),
                                       'height_m': att('unknown: no dated measurement', 'unknown', []), 'roof_form': UNK(), 'signage': att('1952 sign photographed (ast-0040, ast-0041)', 'verified_primary_fact', ['src-0020'], assets_=['ast-0040']), 'entrances': UNK()},
                           carry_rule='Photo evidence is dated 1926, 1935 and 1952. Later states must not inherit these attributes without newer evidence.'))
    elif b in ('bld-0030', 'bld-0032'):
        states.append(dict(id=nbst(), building_ref=b, label='Earlier service station building on this lot (replaced)', period_code='P2', valid_from=None, valid_to=str(YB[b]), validity_basis='Recollections and a c.1965 photo place a station here before the present building; HCPA year built of the present building bounds the end. Start unknown.', validity_precision='unknown', observed_first='1955' if b == 'bld-0030' else '1972', observed_last='1965' if b == 'bld-0030' else '1972',
                           existence=att('present (a different building from today\'s)', 'interpretation', sorted({r for oc in (['occ-0093', 'occ-0089'] if b == 'bld-0030' else ['occ-0090']) for r in OCC[oc]['source_refs']})),
                           attributes={k: UNK() for k in ['footprint', 'height_m', 'roof_form', 'facade', 'signage', 'entrances']}, carry_rule='A separate structure. Never model it from the present building.'))
    states.append(dict(id=nbst(), building_ref=b, label='Present building, early form (as built)', period_code='P2' if YB[b] < 1970 else ('P3' if YB[b] < 2000 else 'P4'), valid_from=str(YB[b]) if b != 'bld-0005' else None, valid_to=None, validity_basis=('HCPA actual year built (assessor value, not verified).' if b != 'bld-0005' else 'See the 1926 state.'), validity_precision='year' if b != 'bld-0005' else 'unknown', observed_first=None, observed_last=None,
                       existence=att('present', 'unverified_assertion', [SID['hcpa']]),
                       attributes={k: UNK() for k in ['footprint', 'height_m', 'storeys', 'roof_form', 'roof_cover', 'exterior_wall', 'facade', 'signage', 'entrances']},
                       carry_rule='Every attribute is unknown until a dated photo, aerial, plan or permit for this period is found. The 2026 assessor description and the City outline must not be copied here.'))
    if p7:
        states.append(dict(id=nbst(), building_ref=b, label='Observed in the 2007 lidar', period_code='P4', valid_from='2007', valid_to='2008', validity_basis='Lidar project year (observation, not a construction date).', validity_precision='year', observed_first='2007', observed_last='2007',
                           existence=att('present', 'estimate', [SID['l07']]),
                           attributes={'footprint': att('elevated returns fill the present City outline (share %.2f); outline not redrawn from 2007 data' % h7['inside_elevated_share'], 'interpretation', [SID['l07'], SID['fp']]),
                                       'height_m': att({'edge_band_p50': h7['eave_or_parapet_p50_m'], 'roof_p50': h7['roof_p50_m'], 'roof_p98': h7['ridge_or_max_p98_m']}, 'estimate', [SID['l07']], unit='m above local ground', method=METH),
                                       'roof_form': att(h7['roof_form_interpretation'], 'interpretation', [SID['l07']]),
                                       'facade': UNK('Street View refs for 2007-2023 are listed in the photo gap file; none described yet.')},
                           carry_rule='Valid for 2007 only.'))
    if b == 'bld-0026':
        states.append(dict(id=nbst(), building_ref=b, label='Strip with the original canopy and storefronts (before the 2008 replacement)', period_code='P4', valid_from=None, valid_to='2008-06-19', validity_basis='Permit 2008-06-19: "remove/replace canopy ex strip center, new storefronts" ($250,000); partial canopy demolition permit 2008-05-08. Issue dates; completion unknown.', validity_precision='day', observed_first=None, observed_last=None,
                           existence=att('present', 'unverified_assertion', [SID['hcpa']]),
                           attributes={'canopy': att('a canopy existed and was removed and replaced from 2008', 'verified_primary_fact', [SID['hcpa']]), 'storefronts': att('replaced from 2008; earlier form unknown', 'verified_primary_fact', [SID['hcpa']]), 'facade': UNK('No pre-2008 photo of the strip located yet. Street View starts 2007-11 on this street; check the 2007 panoramas.')},
                           carry_rule='Do not use the present canopy or storefronts before 2008.'))
    # current
    cur_sv = sorted({(r[3], r[1], r[2], r[4]) for r in sv_b if inper(r[3], PER[4])})
    pre_sv = sorted({(r[3], r[1], r[2], r[4]) for r in sv_b if inper(r[3], PER[3])})
    phys = [p for p in PERMITS if p['building_ref'] == b and p['category'] in PHYS]
    vf = {'bld-0026': ('2008-06', 'Canopy and storefront replacement permit 2008-06-19.'), 'bld-0023': ('2008-02', 'New roof structure permit 2008-02-01; storage room addition 2007-06-19.')}.get(b, (None, 'Start of the present appearance unknown; see the change timeline.'))
    states.append(dict(id=nbst(), building_ref=b, label='Present appearance (observed 2021-2026)', period_code='P5', valid_from=vf[0], valid_to=None, validity_basis=vf[1], validity_precision='month' if vf[0] else 'unknown',
                       observed_first=min([r[0] for r in cur_sv + pre_sv if r[0] >= '2021'] or [None]) if (cur_sv or pre_sv) else None, observed_last=TODAY,
                       existence=att('present', 'verified_primary_fact', [SID['fp'], SID['hcpa']]),
                       attributes={'footprint': att(f"City outline, {o['fp_area_m2']} m2" + ('; elevated 2025 lidar returns fill it (share %.2f)' % h25['inside_elevated_share'] if p25 else ''), 'corroborated_fact' if p25 and h25['inside_elevated_share'] >= 0.8 else 'estimate', [SID['fp']] + ([SID['l25']] if p25 else []), observed=o['fp_lastupdate']),
                                   'frontage_m': att(o['street_span_m'], 'estimate', [SID['fp'], SID['roads']], unit='m'), 'depth_m': att(o['depth_from_street_m'], 'estimate', [SID['fp'], SID['roads']], unit='m'),
                                   'height_m': att({'edge_band_p50': h25['eave_or_parapet_p50_m'], 'roof_p50': h25['roof_p50_m'], 'roof_p98': h25['ridge_or_max_p98_m']}, 'estimate', [SID['l25']], unit='m above local ground', method=METH, observed='2025-01') if p25 else att('pending: 2025 lidar not processed or not resolved for this roof', 'unknown', [SID['l25']]),
                                   'storeys': att(int(hb['stories']), 'unverified_assertion', [SID['hcpa']]),
                                   'roof_form': att(h25['roof_form_interpretation'], 'interpretation', [SID['l25']]) if p25 else UNK('Pending 2025 lidar.'),
                                   'roof_cover': att(', '.join(ci.get('Roof Cover', [])), 'unverified_assertion', [SID['hcpa']]), 'exterior_wall': att(', '.join(ci.get('Exterior Wall', [])), 'unverified_assertion', [SID['hcpa']]),
                                   'facade': att('Street View references listed; not described or measured yet', 'unknown', [EXIST['sv']], assets_=sorted({r[3] for r in cur_sv + pre_sv if r[3]})[:12]),
                                   'signage': att('Sign permits: ' + ('; '.join(f"{p['issue_date']} {p['description'][:60]}" for p in phys if p['category'] == 'sign') or 'none in HCPA list'), 'verified_primary_fact', [SID['hcpa']]),
                                   'entrances': att('Unit addresses from City points (see village-units-frontage.csv); door positions unknown', 'unknown', [SID['addr']])},
                       carry_rule='Valid for the observed range only. Never apply to earlier periods (ADR-3202).'))
    # readiness rows
    for p in PER:
        code = p[0]
        exists = ('yes' if not VAC[b] else 'no: open ground in the 1938-39 aerial') if code == 'P1' else ('yes (assessor year %d, unverified)' % YB[b] if int(p[3][:4]) > YB[b] else ('earlier service station building, form unknown' if b in ('bld-0030', 'bld-0032') and code in ('P2', 'P3') else ('no or unknown: present building dates from %d (assessor)' % YB[b])))
        photos = sorted(a for a in PHOTO[b] if inper(adate(a), p) and A_ALL[a]['asset_type'] == 'photograph')
        svp = sorted({r[2] for r in sv_b if inper(r[3], p)})
        row = dict(building_ref=b, site_address=o['site'], period=code, period_label=p[1], exists=exists)
        def setc(k, v, c): row[k] = v; row[k + '_confidence'] = c
        if code == 'P1' and VAC[b]:
            for k in ['footprint', 'height', 'roof', 'facade', 'signage', 'entrances']: setc(k, 'not applicable (vacant)', 'high')
            row['photo_coverage'] = 'vertical: 1938-39 aerial (%s)' % a38; row['readiness'] = 'vacant lot: model open ground'
        elif code == 'P1':
            setc('footprint', 'present in 1938-39 aerial; outline not traced', 'low'); setc('height', '2 storeys (NRHP, Burgert 1926 photo); no measured height', 'medium'); setc('roof', 'unknown', 'none'); setc('facade', 'Burgert photographs 1926, 1935', 'medium'); setc('signage', 'unknown', 'none'); setc('entrances', 'six arcade units (NRHP); positions unknown', 'low')
            row['photo_coverage'] = '; '.join(photos + [a38]); row['readiness'] = 'R1 (position, storeys and photos; footprint untraced)'
        elif code == 'P5':
            setc('footprint', 'City outline 2025-26' + (' consistent with 2025 lidar' if p25 else ' (not lidar-checked yet)'), 'medium' if p25 else 'low')
            setc('height', ('2025 lidar: edge %.1f m, median %.1f m, p98 %.1f m' % (h25['eave_or_parapet_p50_m'], h25['roof_p50_m'], h25['ridge_or_max_p98_m'])) if p25 else 'pending 2025 lidar; HCPA %g storeys' % hb['stories'], 'medium' if p25 else 'low')
            setc('roof', ', '.join(ci.get('Roof Cover', [])) + ('; ' + h25['roof_form_interpretation'] if p25 else ''), 'medium' if p25 else 'low')
            setc('facade', '%d Street View panoramas since Oct 2024 (metadata only, not described)' % len(svp) if svp else 'no post-Helene photo', 'low' if svp else 'none')
            setc('signage', 'same panoramas; sign permits in timeline' if svp else 'unknown', 'low' if svp else 'none')
            setc('entrances', 'unit addresses from City points; doors unknown', 'low')
            row['photo_coverage'] = '; '.join(svp[:8] + photos)
            row['readiness'] = 'R2 (footprint and height; facade references not yet read)' if p25 else 'R1+ (footprint; height pending)'
        elif code == 'P4':
            setc('footprint', 'consistent with 2007 lidar (outline not redrawn)' if p7 else 'unknown for this period (current outline not carried back)', 'low' if p7 else 'none')
            setc('height', ('2007 lidar: edge %.1f m, median %.1f m' % (h7['eave_or_parapet_p50_m'], h7['roof_p50_m'])) if p7 else 'unknown (2007 lidar did not resolve this roof)', 'low' if p7 else 'none')
            setc('roof', h7['roof_form_interpretation'] if p7 else 'unknown', 'low' if p7 else 'none')
            setc('facade', '%d Street View panoramas 2007 to Sep 2024 (metadata only)' % len(svp) if svp else 'no dated photo', 'low' if svp else 'none')
            setc('signage', 'panoramas plus sign permits' if svp else 'unknown', 'low' if svp else 'none')
            setc('entrances', 'unknown', 'none')
            row['photo_coverage'] = '; '.join(svp[:8] + photos)
            row['readiness'] = 'R2 (2007 height, low confidence)' if p7 else ('R1 (position and existence)' if 'yes' in exists else 'R0')
        else:
            for k in ['footprint', 'height', 'roof', 'signage', 'entrances']: setc(k, 'unknown', 'none')
            setc('facade', ('dated photos: ' + ', '.join(photos)) if photos else 'no dated photo', 'low' if photos else 'none')
            row['photo_coverage'] = '; '.join(photos)
            row['readiness'] = ('R1 (existence; photos only)' if photos else 'R0 (existence only, from assessor year)') if 'yes' in exists else ('R0 (earlier building, form unknown)' if 'earlier' in exists else 'not built (per assessor year)')
        RROWS.append(row)
rcols = ['building_ref', 'site_address', 'period', 'period_label', 'exists', 'footprint', 'footprint_confidence', 'height', 'height_confidence', 'roof', 'roof_confidence', 'facade', 'facade_confidence', 'signage', 'signage_confidence', 'entrances', 'entrances_confidence', 'photo_coverage', 'readiness']
with open(ROOT / 'archive' / 'village-reconstruction-readiness.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=rcols); w.writeheader(); w.writerows(RROWS)

# ---------- photo gaps per building, period and angle ----------
GROWS = []
ANG = ['front', 'oblique_before', 'oblique_after', 'front_across', 'rear', 'vertical_aerial']
AERP = {'P1': ('covered', a38), 'P2': ('identified (UF 1947, 1948, 1957, 1968, 1969 flights; frames not located)', ''), 'P3': ('identified (UF 1982, 1984, 1990 flights)', ''), 'P4': ('identified (County orthos 2013-2023, link only)', ''), 'P5': ('gap (no post-Helene vertical imagery found; 2025 lidar only)', '')}
for o in sorted(G, key=lambda o: o['street_station_m']):
    b = o['building_id']
    for p in PER:
        if p[0] == 'P1' and VAC[b]: continue
        if p[0] in ('P2', 'P3') and YB[b] >= int(p[3][:4]) and b not in ('bld-0030', 'bld-0032'): continue
        photos = sorted(a for a in PHOTO[b] if inper(adate(a), p) and A_ALL[a]['asset_type'] == 'photograph' and A_ALL[a].get('repository') != 'Google Maps')
        for ang in ANG:
            if ang == 'vertical_aerial':
                st, ref = AERP[p[0]]
            else:
                hits = sorted({(r[3], r[2]) for r in SVROWS if r[0] == b and inper(r[3], p) and (r[1] == ang or (ang == 'front' and r[1].startswith('front (')))})
                if hits: st, ref = 'covered by Street View metadata (image not reviewed; Google ToS, reference only)', '; '.join(f'{h[1]} ({h[0]})' for h in hits[-3:])
                elif ang == 'front' and photos: st, ref = 'covered by dated photo (angle to confirm)', '; '.join(photos)
                else: st, ref = 'gap', ''
            need = '' if st.startswith('covered') else ('photo wanted: ' + {'front': 'straight-on view of the storefronts', 'oblique_before': 'angled view from the north', 'oblique_after': 'angled view from the south', 'front_across': 'view from across the boulevard', 'rear': 'rear or alley view', 'vertical_aerial': 'dated vertical aerial'}[ang])
            GROWS.append(dict(building_ref=b, site_address=o['site'], period=p[0], angle=ang, status=st, best_reference=ref, need=need))
with open(ROOT / 'archive' / 'village-architecture-photo-gaps.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(GROWS[0].keys())); w.writeheader(); w.writerows(GROWS)

# ---------- photo coverage update (adds columns, keeps rows and status) ----------
pcrows = list(csv.DictReader(open(ROOT / 'archive' / 'village-photo-coverage.csv')))
occ_by_biz = {}
for x in CAT['occupancies']: occ_by_biz.setdefault(x['business_ref'], []).append(x)
cand_n = 0
for r in pcrows:
    bl, cands = set(), set()
    for x in occ_by_biz.get(r['business_id'], []):
        bl.add(x['building_ref'])
        f0, l0 = (x.get('first_observed') or '')[:7], (x.get('last_observed') or '')[:7]
        if not f0 or not l0: continue
        for s in SVROWS:
            if s[0] == x['building_ref'] and f0 <= s[3][:7] <= l0: cands.add(f'{s[2]} ({s[3]})')
    r['building_refs'] = ';'.join(sorted(bl))
    r['streetview_in_occupancy_span'] = ';'.join(sorted(cands)[:6])
    if cands and r['status'].startswith('NO PHOTO'): cand_n += 1
_crlf = b'\r\n' in open(ROOT / 'archive' / 'village-photo-coverage.csv', 'rb').read()
with open(ROOT / 'archive' / 'village-photo-coverage.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(pcrows[0].keys()), lineterminator='\r\n' if _crlf else '\n'); w.writeheader(); w.writerows(pcrows)
json.dump({'no_photo_rows_with_sv_candidates': cand_n, 'rows': len(pcrows), 'no_photo_rows': sum(1 for r in pcrows if r['status'].startswith('NO PHOTO'))}, open(WORK / 'photo_cov_stats.json', 'w'))

# ---------- change timeline ----------
T = []
def tl(b, date, kind, desc, ev, refs, phys='', ref=''):
    T.append(dict(building_ref=b, site_address=BYB[b]['site'] if b in BYB else BNAME.get(b, ''), date=date, change_type=kind, description=desc, physical_change=phys, evidence_class=ev, source_refs=';'.join(refs), record_ref=ref))
for o in G:
    b = o['building_id']
    tl(b, '1938-11/1939-01', 'aerial observation', 'Bay Isle Building standing' if not VAC[b] else 'Open ground, no building', 'verified_primary_fact', [SID['a38']], 'no', a38)
    if b != 'bld-0005': tl(b, str(YB[b]), 'construction (assessor year)', 'Present building built, per HCPA actual year built', 'unverified_assertion', [SID['hcpa']], 'yes')
    if pub(H7.get(b, {}), '2007') if H7.get(b) else False: tl(b, '2007', 'lidar observation', 'Roof median %.1f m above ground' % H7[b]['roof_p50_m'], 'estimate', [SID['l07']], 'no')
    if pub(H25.get(b, {}), '2025') if H25.get(b) else False: tl(b, '2025-01', 'lidar observation', 'Roof median %.1f m above ground' % H25[b]['roof_p50_m'], 'estimate', [SID['l25']], 'no')
    svd = sorted({r[3] for r in SVROWS if r[0] == b})
    if svd: tl(b, f'{svd[0]}/{svd[-1]}', 'photo coverage', f'Street View captures in {len(svd)} months ({svd[0]} to {svd[-1]}), metadata only', 'verified_primary_fact', [EXIST['sv']], 'no')
    for x in (d['x'].get('extraFeatures') or [] for d in [HCB[o['folio']]]):
        for e in x:
            if e['description'].strip() in ('FOUNTAIN LARGE', 'CANOPY GAS PUMP', 'CARPORT', 'DECK WOOD', 'WALL CBS'): tl(b, str(e['year']), 'site feature (assessor)', f"{e['description'].strip().title()} (HCPA extra feature year)", 'unverified_assertion', [SID['hcpa']], 'yes')
tl('bld-0005', '1925-08/1926-04', 'construction', 'Bay Isle Building begun August 1925, ready April 1926 (NRHP)', 'unverified_assertion', ['src-0012'], 'yes')
tl('bld-0005', '1926-01-13', 'photo', 'Under construction, scaffolding (Burgert)', 'verified_primary_fact', ['src-0012'], 'no', 'ast-0037')
tl('bld-0030', '1955/1965', 'earlier building', 'Service station on the lot (Phillips 66 recalled mid-1950s; Standard photographed about 1965); replaced by the 1995 store', 'interpretation', sorted({r for oc in ['occ-0093', 'occ-0089'] for r in OCC[oc]['source_refs']}), 'yes')
tl('bld-0032', '1972', 'earlier building', 'Shell service station recalled on the lot; replaced by the 1996 7-Eleven', 'community_recollection', OCC['occ-0090']['source_refs'], 'yes')
for p in PERMITS:
    tl(p['building_ref'], p['issue_date'], 'permit: ' + p['category'], p['description'], 'verified_primary_fact', [SID['hcpa']], 'yes' if p['category'] in PHYS else 'no', EVT_BY_PERMIT.get(id(p), ''))
cl = {c['id']: c for c in CAT['claims']}
T.append(dict(building_ref='bld-0006', site_address='Davis Islands Coliseum (outside the Village blocks)', date='1967-01-26', change_type='fire', description=cl['clm-0267']['value'], physical_change='yes', evidence_class=cl['clm-0267']['evidence_class'], source_refs=';'.join(cl['clm-0267']['source_refs']), record_ref='clm-0267'))
T.append(dict(building_ref='bld-0006', site_address='Davis Islands Coliseum (outside the Village blocks)', date='1967', change_type='demolition', description=cl['clm-0268']['value'], physical_change='yes', evidence_class=cl['clm-0268']['evidence_class'], source_refs=';'.join(cl['clm-0268']['source_refs']), record_ref='clm-0268'))
T.sort(key=lambda r: (r['building_ref'], r['date']))
with open(DS / 'village-building-change-timeline.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(T[0].keys())); w.writeheader(); w.writerows(T)

# ---------- write catalog package ----------
def dump(name, rows):
    with open(PKG / f'{name}.json', 'w') as f: json.dump(rows, f, indent=1, ensure_ascii=False); f.write('\n')
dump('sources', list(S.values())); dump('claims', claims); dump('assets', assets); dump('events', events); dump('commercial-units', units); dump('building-states', states)
print(json.dumps(dict(sources=len(S), claims=len(claims), assets=len(assets), events=len(events), units=len(units), states=len(states), permits=len(PERMITS), readiness_rows=len(RROWS), gap_rows=len(GROWS), timeline_rows=len(T), occ_linked=len(occ_changed), lidar2025=LIDAR25_OK, ids=dict(src=nsrc.n - 1, clm=nclm.n - 1, ast=nast.n - 1, evt=nevt.n - 1, unt=nunt.n - 1, bst=nbst.n - 1)), indent=1))
