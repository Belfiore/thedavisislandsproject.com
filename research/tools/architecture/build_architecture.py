#!/usr/bin/env python3
"""Build the Village architecture evidence package (research/village-architecture, ADR-3201 to ADR-3203).

Inputs are raw downloads kept outside Git in WORK (default /workspace/davis-islands/work/architecture):
  village_parcels_geom.json   HCPA parcel polygons for the 18 Village parcels (from the batch 3 HC_Parcels extract, src-0095)
  city_fp.geojson             City of Tampa BuildingFootprint layer 0, Village bbox (src-3201)
  addr.geojson, roads.geojson City of Tampa AddressPointsInfo and RoadsCenterlineInfo (src-3202, src-3203)
  hcpa_parceldata_village.json HCPA ParcelData per parcel, owner/mailing/sales fields dropped on download (src-3217)
  geom_out.json, heights_2007.json, heights_2025.json (optional), sv_meta.json  from geom.py, heights.py, sv.py
  a1938_village.png           Hillsborough County 1938-39 USDA mosaic crop (src-3206)
Run with the research venv: python research/tools/architecture/build_architecture.py
"""
import csv, json, hashlib, os, re, shutil, datetime
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
WORK = Path(os.environ.get('ARCH_WORK', '/workspace/davis-islands/work/architecture'))
DS = ROOT / 'datasets' / 'architecture'; DS.mkdir(parents=True, exist_ok=True)
PKG = ROOT / 'architecture' / 'catalog'; PKG.mkdir(parents=True, exist_ok=True)
TODAY = '2026-12-16'; BY = 'Hattie the Historian (research bot)'
CONF = {'verified_primary_fact': 'verified', 'corroborated_fact': 'supported', 'interpretation': 'inferred', 'estimate': 'approximate',
        'community_recollection': 'recollection', 'unverified_assertion': 'unverified', 'speculation': 'unverified', 'unknown': 'unknown'}
G = json.load(open(WORK / 'geom_out.json'))
H7 = {h['building_id']: h for h in json.load(open(WORK / 'heights_2007.json'))}
H25 = {h['building_id']: h for h in json.load(open(WORK / 'heights_2025.json'))} if (WORK / 'heights_2025.json').exists() else {}
SV = json.load(open(WORK / 'sv_meta.json'))
HC = json.load(open(WORK / 'hcpa_parceldata_village.json'))
ADDR = json.load(open(WORK / 'addr.geojson'))['features']
CAT = {n: json.load(open(ROOT / 'catalog' / f'{n}.json')) for n in ['buildings', 'assets', 'occupancies', 'businesses', 'commercial-units', 'claims', 'events']}
BNAME = {b['id']: b['name'] for b in CAT['buildings']}
LIDAR25_OK = bool(H25)

class Ids:
    def __init__(s, p): s.p, s.n = p, 3201
    def __call__(s):
        v = f'{s.p}-{s.n:04d}'; s.n += 1; return v
nsrc, nclm, nast, nevt, nunt, nbst = Ids('src'), Ids('clm'), Ids('ast'), Ids('evt'), Ids('unt'), Ids('bst')

# ---------- sources ----------
S = {}
def src(key, **kw):
    kw = dict(id=nsrc(), **kw); kw.setdefault('retrieved_on', TODAY); S[key] = kw; return kw['id']
src('fp', title='City of Tampa GIS, BaseMaps/BuildingFootprint FeatureServer layer 0 (Village extract)', creator='City of Tampa GIS', publisher='City of Tampa', url='https://arcgis.tampagov.net/arcgis/rest/services/BaseMaps/BuildingFootprint/FeatureServer/0', source_type='GIS building footprints', kind='dataset', tier='A', access_status='examined', rights='City of Tampa public GIS data (copyright text "City of Tampa: GIS"). Geometry is factual public-record data; attribution kept.', examined_scope='All 304 footprints in the bbox -82.4560,27.9240,-82.4505,27.9285 downloaded 2026-12-16; one footprint per Village parcel matched (18).', reliability_notes='Capture method not documented in the service. LASTUPDATE dates for the 18 Village footprints run 2025-02-04 to 2026-11-24. For many Village footprints the polygon area equals the assessor gross area to the square foot, which suggests outlines were drawn from assessor sketches and include canopies. BLDGHEIGHT is 0 and EAVEHEIGHT, ROOFFORM and FLOORCOUNT are empty for all 18.')
src('addr', title='City of Tampa GIS, BaseMaps/AddressPointsInfo FeatureServer layer 0 (Village extract)', creator='City of Tampa GIS', publisher='City of Tampa', url='https://arcgis.tampagov.net/arcgis/rest/services/BaseMaps/AddressPointsInfo/FeatureServer/0', source_type='GIS address points', kind='dataset', tier='A', access_status='examined', rights='City of Tampa public GIS data; attribution kept.', examined_scope='636 points in the Village bbox; 70 on E Davis Blvd 199-340 read, including retired addresses.', reliability_notes='Points are mostly "Placed on Map"; positions show which building an address belongs to, not door positions. STATUS distinguishes Current and Retired addresses.')
src('roads', title='City of Tampa GIS, BaseMaps/RoadsCenterlineInfo FeatureServer layer 0 (Village extract)', creator='City of Tampa GIS', publisher='City of Tampa', url='https://arcgis.tampagov.net/arcgis/rest/services/BaseMaps/RoadsCenterlineInfo/FeatureServer/0', source_type='GIS street centerlines', kind='dataset', tier='A', access_status='examined', rights='City of Tampa public GIS data; attribution kept.', examined_scope='42 segments; E Davis Blvd segments merged to measure setbacks and street stations.', reliability_notes='Centerline of a divided boulevard; setbacks are measured to the centerline, not the curb.')
src('l07', title='USGS 3DEP Lidar Point Cloud, project FL_HillsboroughCo_2007 (Entwine Point Tile copy in the usgs-lidar-public bucket)', creator='U.S. Geological Survey and partners', publisher='USGS / AWS Open Data', url='https://s3-us-west-2.amazonaws.com/usgs-lidar-public/FL_HillsboroughCo_2007/ept.json', source_type='airborne lidar point cloud', kind='dataset', tier='A', access_status='examined', rights='U.S. Government work, public domain.', examined_scope='915,690 points inside -82.4560,27.9240,-82.4505,27.9285 read from 58 EPT nodes (source tile FL_HillsboroughCo_2007_000222). Not stored in Git.', reliability_notes='Year from the project name only; GPS time is week-seconds so the flight date is not recoverable from the points. Classes present: 1, 2, 7, 9, 12; class 7 here holds many elevated returns, so roof returns were taken as every class except 2, 9 and 12. Several Village roofs (202, 205, 210, 212, 302, 311, 340) show few elevated returns inside the current outline; those heights are not published.')
src('l25', title='USGS 3DEP Lidar Point Cloud, project FL_HillsboroughPinellas_B24, tiles LID2025_471502_W and LID2025_471503_W', creator='U.S. Geological Survey and partners', publisher='USGS', url='https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/FL_HillsboroughPinellas_B24/FL_HillsboroughPinellas_1_B24/LAZ/', source_type='airborne lidar point cloud', kind='dataset', tier='A', access_status='examined' if LIDAR25_OK else 'identified', rights='U.S. Government work, public domain.', examined_scope=('Village points cut from the two LAZ tiles (about 1.7 GB, not in Git). Same project as the storms DEM (src-1212), lidar flown 2025-01-08 to 2025-01-30.' if LIDAR25_OK else 'Tiles identified and download started 2026-12-16; the transfer from rockyweb was too slow to finish in this batch, so 2025 heights are not computed yet. The bare-earth DEM from the same project (src-1212) is already used for ground.'), reliability_notes='Flown 2025-01-08 to 2025-01-30, after Helene and Milton, before the 2025 repairs listed in the permits.')
src('a38', title='Hillsborough County, Aerials/HC_Aerials1938_WGS ImageServer (1938-1939 USDA aerial mosaic)', creator='U.S. Department of Agriculture (photography); Hillsborough County (mosaic)', publisher='Hillsborough County', url='https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/HC_Aerials1938_WGS/ImageServer', source_type='historical aerial mosaic', kind='primary', tier='A', access_status='examined', date_published=None, rights='Photographs are USDA federal work (public domain). The county mosaic adds georeferencing; the service gives no reuse restriction. A 900 px Village crop is committed with attribution.', examined_scope='Village crop -82.4552,27.9245 to -82.4515,27.9282 exported at about 0.46 m per pixel (native 2.5 ft) and compared with the City footprints.', reliability_notes='County description: photographed November 1938 to January 1939, from the FDOT aerial archive and UF Aerial Photography: Florida; "not for measurement use". Building presence and absence are readable; outlines are not precise.')
src('acty', title='Hillsborough County aerial ImageServers 2013, 2014, 2016, 2017, 2018, 2020, 2022 and 2023', creator='Hillsborough County (2023: Pictometry International for the Property Appraiser)', publisher='Hillsborough County', url='https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials', source_type='orthoimagery services', kind='dataset', tier='A', access_status='partial', rights='County imagery; reuse terms not stated in the services. 2023 is Pictometry imagery credited to the Property Appraiser. Catalogued and linked only; nothing downloaded into Git.', examined_scope='Service metadata read (pixel size 0.08 to 0.23 m). Images not yet compared with footprints; a 2022 export returned blank tiles.', reliability_notes='Best free source for a footprint check per year from 2013.')
src('uf', title='UF Aerial Photography: Florida, Hillsborough County flights (1938, 1939, 1947, 1948, 1957, 1968, 1969, 1982, 1984, 1990)', creator='USDA and other federal agencies; University of Florida Map & Imagery Library', publisher='University of Florida Digital Collections', url='https://www.uflib.ufl.edu/aerials/', identifier='UF00071755', source_type='historical aerial photograph series', kind='primary', tier='A', access_status='identified', rights='Federal flights are public domain; UF digitization. Confirm each flight rights statement before download.', examined_scope='Flight list and item links read. Frames covering the Village not yet located on the index sheets.', reliability_notes='Single frames, unrectified. The 1957 and 1968 flights fall in the Village build-out years.')
src('aplus', title='FDOT Surveying and Mapping, Aerial Photo Look-Up System (APLUS)', creator='Florida Department of Transportation', publisher='FDOT', url='https://fdotwww.blob.core.windows.net/sitefinity/docs/default-source/co-gis/aplus/', source_type='aerial photography archive', kind='primary', tier='A', access_status='identified', rights='Florida public record; reuse terms per FDOT.', examined_scope='Identified from the FDOT available-years list; not queried.', reliability_notes='Holds statewide flights from the 1940s on; needs the APLUS web app (browser).')
src('ee', title='USGS EROS Aerial Photo Single Frames (EarthExplorer)', creator='U.S. Geological Survey', publisher='USGS', url='https://www.usgs.gov/centers/eros/science/usgs-eros-archive-aerial-photography-aerial-photo-single-frames', source_type='aerial photography archive', kind='primary', tier='A', access_status='identified', rights='U.S. Government work, public domain.', examined_scope='Not searched: EarthExplorer search and download need a free login, which the research bot does not create.', reliability_notes='Likely holds 1940s-1990s frames over Tampa.')
src('cta', title='City of Tampa Archives and Records, general holdings list', creator='City of Tampa City Clerk', publisher='City of Tampa', url='https://www.tampa.gov/city-clerk/info/archives/records', source_type='archive finding aid', kind='secondary', tier='B', access_status='examined', rights='Public web page; cite and link.', examined_scope='Holdings list read: Engineering Plans, Zoning Records, Sanborn maps (volumes 1 and 3), City Directories, Tampa Photo Supply collection, Urban Renewal records.', reliability_notes='No item-level listing for Davis Islands buildings; needs an archives request.')
src('usfbp', title='USF Tampa Special Collections, "Blueprints and site plans, bulk 1910-1938" and Davis Islands archival objects', creator='USF Libraries', publisher='USF Libraries Tampa Special Collections (ArchivesSpace)', url='https://archives.lib.usf.edu/repositories/2/archival_objects/177070', identifier='archival_objects/177070; 218462; 192953', source_type='archive finding aid', kind='secondary', tier='B', access_status='identified', rights='Finding aid; holdings rights per USF.', examined_scope='Titles seen in search results only. The ArchivesSpace pages returned 403 to the research fetcher and need a browser.', reliability_notes='May hold 1920s plans; whether any Village building is included is unknown.')
src('fmsf', title='Florida Master Site File, historic structure forms for Davis Islands', creator='Florida Division of Historical Resources', publisher='Florida Department of State', url='https://dos.fl.gov/historical/preservation/master-site-file/', source_type='state historic site inventory', kind='primary', tier='A', access_status='identified', rights='State records; access by request.', examined_scope='Not queried. Site forms often hold construction dates, materials and photos for surveyed buildings.', reliability_notes='Which Village buildings have forms is unknown.')
src('cpermit', title='City of Tampa GIS, Planning/PermitsAll FeatureServer layer 0 (Village extract)', creator='City of Tampa', publisher='City of Tampa', url='https://arcgis.tampagov.net/arcgis/rest/services/Planning/PermitsAll/FeatureServer/0', source_type='permit locations', kind='dataset', tier='A', access_status='examined', rights='City of Tampa public GIS data.', examined_scope='6 records in the Village bbox (count query).', reliability_notes='Recent permits only; HCPA ParcelData is the longer list (src-1213).')
src('contour', title='City of Tampa GIS, Elevation/OneFootContour and TwoFootContour', creator='City of Tampa', publisher='City of Tampa', url='https://arcgis.tampagov.net/arcgis/rest/services/Elevation', source_type='elevation contours', kind='dataset', tier='A', access_status='identified', rights='City of Tampa public GIS data.', examined_scope='Service list read; not downloaded.', reliability_notes='Source date not checked; the 2025 3DEP DEM (src-1212) is the preferred terrain.')
src('hcpa', title='Hillsborough County Property Appraiser ParcelData: building characteristics, sketch sub-areas, extra features and permits for the 18 Village parcels', creator='Hillsborough County Property Appraiser', publisher='Hillsborough County Property Appraiser', url='https://gis.hcpafl.org/CommonServices/property/search/ParcelData', identifier='ParcelData?pin=<STRAP>', source_type='property records', kind='primary', tier='A', access_status='examined', rights='Public records. Owner, mailing address, sales history and street-level URL fields were dropped on download and are not stored.', examined_scope='18 parcels, retrieved 2026-12-16: year built, building type, stories, units, gross and heated area, construction elements, sketch sub-area codes with areas and perimeters, extra features with years, permit list (89 rows).', reliability_notes='Assessor data. Year built is the assessor value and can reflect an estimate. The sketch is given as area codes with areas and perimeters only (no vertices). Permit descriptions are truncated at about 50 characters and start in 2005 for this list; older permits are not in this service.')
SID = {k: v['id'] for k, v in S.items()}
EXIST = {'parcels': 'src-0095', 'sv': 'src-0098', 'dem25': 'src-1212', 'nrhp': 'src-0012', 'accela': 'src-0142', 'sanborn': 'src-0035', 'permits': 'src-1213'}

# ---------- helpers ----------
claims, assets, events, units, states = [], [], [], [], []
def claim(subject, predicate, value, ev, refs, citation, start=None, end=None, precision='unknown', notes=None, cfl=None):
    c = dict(id=nclm(), subject=subject, predicate=predicate, value=str(value), start=start, end=end, precision=precision, evidence_class=ev,
             confidence=CONF[ev], source_refs=refs, citation=citation, notes=notes, conflict_refs=cfl or [], recorded_on=TODAY, recorded_by=BY)
    claims.append(c); return c['id']
def ft(m): return round(m * 3.28084, 1)
HCB = {}
for fo, x in HC.items():
    b = x['buildings'][0]; ci = {}
    for c in b['constructionInfo']:
        if c['constructionDetail'] and c['constructionDetail'].get('description'):
            ci.setdefault(c['element']['description'], []).append(c['constructionDetail']['description'])
    HCB[fo] = dict(b=b, ci=ci, x=x)

# ---------- datasets: footprints, parcels, metrics ----------
fc = {'type': 'FeatureCollection', 'name': 'village-footprints-city-2026', 'features': []}
pc = {'type': 'FeatureCollection', 'name': 'village-parcels-hcpa', 'features': []}
for o in G:
    fc['features'].append({'type': 'Feature', 'id': o['building_id'], 'geometry': o['geom_fp'], 'properties': {
        'building_ref': o['building_id'], 'site_address': o['site'], 'hcpa_folio': o['folio'], 'city_objectid': o['fp_objectid'], 'city_lastupdate': o['fp_lastupdate'],
        'area_m2': o['fp_area_m2'], 'source_refs': [SID['fp']], 'valid_as_of': o['fp_lastupdate'], 'period_rule': 'Current outline only. Do not use for earlier periods without dated evidence (ADR-3202).',
        'evidence_class': 'estimate', 'note': 'City outline, capture method undocumented; may include canopies.'}})
    pc['features'].append({'type': 'Feature', 'id': 'parcel-' + o['folio'], 'geometry': o['geom_parcel'], 'properties': {'hcpa_folio': o['folio'], 'site_address': o['site'], 'building_ref': o['building_id'], 'area_m2': o['parcel_area_m2'], 'source_refs': [EXIST['parcels']], 'note': 'Assessor parcel, not a survey.'}})
for f in fc['features'] + pc['features']:
    for ring in f['geometry']['coordinates']:
        for pt in ring: pt[0], pt[1] = round(pt[0], 7), round(pt[1], 7)
json.dump(fc, open(DS / 'village-footprints-city-2026.geojson', 'w'), indent=1)
json.dump(pc, open(DS / 'village-parcels-hcpa-2026.geojson', 'w'), indent=1)
mcols = ['building_ref', 'site_address', 'side', 'hcpa_folio', 'city_footprint_objectid', 'city_footprint_lastupdate', 'parcel_area_m2', 'footprint_area_m2', 'footprint_area_ft2', 'hcpa_gross_area_ft2', 'hcpa_heated_area_ft2', 'footprint_vs_hcpa_gross_pct', 'perimeter_m', 'oriented_box_long_m', 'oriented_box_short_m', 'span_along_street_m', 'depth_from_street_m', 'facade_edges_facing_davis_m', 'setback_to_centerline_m', 'street_station_m', 'centroid_lon', 'centroid_lat', 'vertex_count', 'evidence_class', 'method']
with open(DS / 'village-building-metrics.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(mcols)
    for o in sorted(G, key=lambda o: o['street_station_m']):
        b = HCB[o['folio']]['b']
        w.writerow([o['building_id'], o['site'], o['side'], o['folio'], o['fp_objectid'], o['fp_lastupdate'], o['parcel_area_m2'], o['fp_area_m2'], o['fp_area_ft2'], b['grossArea'], b['heatedArea'],
                    round(100 * (o['fp_area_ft2'] - b['grossArea']) / b['grossArea'], 1), o['fp_perimeter_m'], o['mrr_long_m'], o['mrr_short_m'], o['street_span_m'], o['depth_from_street_m'],
                    o['facade_edge_len_m'], o['setback_m'], o['street_station_m'], o['centroid_lon'], o['centroid_lat'], o['n_vertices'], 'estimate',
                    'Computed in NAD83 / UTM 17N from the City footprint and the merged E Davis Blvd centerline. Facade edges: footprint edges within 15 degrees of the street direction and within 4 m of the nearest edge.'])

# ---------- lidar heights ----------
hcols = ['building_ref', 'site_address', 'lidar_epoch', 'valid_as_of', 'ground_navd88_m', 'ground_points', 'roof_points', 'roof_points_per_m2', 'inside_elevated_share', 'published', 'edge_band_p50_m', 'roof_p10_m', 'roof_p50_m', 'roof_p90_m', 'roof_p98_m', 'p90_minus_p10_m', 'single_plane_slope_deg', 'plane_resid_iqr_m', 'roof_form_interpretation', 'storey_estimate', 'evidence_class', 'method']
METH = ('Ground: median of class 2 returns 2-20 m outside all Village footprints around the building. Roof: returns of every class except ground, water and overlap inside the footprint shrunk by 0.75 m. Edge band: 0.75-2.25 m inside the outline (parapet or eave). Heights above local ground, metres. Expected error about 0.3-0.5 m on flat roofs; trees over roofs bias high percentiles. Roof form is a heuristic from the height spread and a single-plane fit.')
def pub(h, epoch):
    if epoch == '2007': return h.get('inside_elevated_share') is not None and h['inside_elevated_share'] >= 0.7 and 'roof_p50_m' in h
    return 'roof_p50_m' in h and (h.get('inside_elevated_share') or 0) >= 0.5
with open(DS / 'village-lidar-heights.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(hcols)
    for epoch, HH, va in [('2007', H7, '2007'), ('2025', H25, '2025-01')]:
        for o in sorted(G, key=lambda o: o['street_station_m']):
            h = HH.get(o['building_id'])
            if not h: continue
            p = pub(h, epoch)
            w.writerow([o['building_id'], o['site'], epoch, va, h.get('ground_navd88_m'), h.get('ground_points'), h.get('roof_points'), h.get('roof_pts_per_m2'), h.get('inside_elevated_share'), 'yes' if p else 'no: too few elevated returns inside the outline',
                        *(h.get(k) if p else '' for k in ['eave_or_parapet_p50_m', 'roof_p10_m', 'roof_p50_m', 'roof_p90_m', 'ridge_or_max_p98_m', 'p90_minus_p10_m', 'single_plane_slope_deg', 'plane_resid_iqr_m', 'roof_form_interpretation', 'storey_estimate']),
                        'estimate', METH])

# ---------- HCPA characteristics and permits ----------
ccols = ['building_ref', 'site_address', 'hcpa_folio', 'year_built_assessor', 'effective_year_assessor', 'building_type', 'stories', 'units', 'gross_area_ft2', 'heated_area_ft2', 'class', 'exterior_wall', 'roof_structure', 'roof_cover', 'condition', 'sketch_subareas', 'extra_features_with_year', 'as_of', 'source_ref', 'evidence_class']
EFF = {r['folio']: r for r in csv.DictReader(open(ROOT / 'datasets' / 'parcels' / 'hcpa-parcels-davis-islands-2026-12-15.csv'))}
BYF = {o['folio']: o for o in G}
with open(DS / 'hcpa-building-characteristics-2026-12-16.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(ccols)
    for fo in sorted(HCB, key=lambda k: BYF[k]['street_station_m']):
        d = HCB[fo]; b = d['b']; ci = d['ci']
        sk = '; '.join(re.sub(r'\s+', ' ', l.strip()) for l in b['sketch'].replace('\r', '\n').split('\n') if l.strip() and l.strip() != '.')
        xf = '; '.join(f"{e['description'].strip()} ({e['year']})" for e in (d['x'].get('extraFeatures') or []))
        w.writerow([BYF[fo]['building_id'], BYF[fo]['site'], fo, b['yearBuilt'], EFF.get(fo, {}).get('effective_year_eff', ''), b['type']['description'].strip(), b['stories'], b['units'], b['grossArea'], b['heatedArea'],
                    '; '.join(ci.get('Class', [])), '; '.join(ci.get('Exterior Wall', [])), '; '.join(ci.get('Roof Structure', [])), '; '.join(ci.get('Roof Cover', [])), '; '.join(ci.get('Condition', [])), sk, xf, TODAY, SID['hcpa'], 'unverified_assertion'])
def pcat(d):
    u = d.upper()
    if 'DEMO' in u and 'INT' not in u and 'NON-STRUCTURAL' not in u: return 'demolition (partial)' if 'PARTIAL' in u else 'demolition'
    if 'STORM' in u or 'FLOOD' in u or 'FEMA' in u: return 'storm repair'
    if 'SIGN' in u: return 'sign'
    if 'AWNING' in u or 'CANOPY' in u or 'STOREFRONT' in u or 'WINDOW' in u or 'DOOR' in u or 'FACADE' in u or 'EXTERIOR' in u or 'EXT RMDL' in u or 'INT/EXT' in u: return 'facade or exterior'
    if 'ADDN' in u or 'ADDITION' in u or 'DECK' in u or 'PATIO' in u or 'WALKWAY' in u or 'RAMP' in u or 'BOLLARD' in u: return 'addition or site work'
    if 'ROOF' in u: return 'roof'
    if 'CHANGE OF USE' in u or 'CNVRT' in u or 'CONVERT' in u or 'CNVERT' in u or 'TURN AN EXISTING' in u: return 'change of use'
    if 'RMDL' in u or 'REMODEL' in u or 'REMOD' in u or 'ALTERATION' in u or 'RENOVATION' in u or 'INT REM' in u or 'DEMO' in u: return 'interior renovation'
    if any(k in u for k in ['A/C', 'AC ', 'AC CHANGE', 'HVAC', 'DUCT', 'PANEL', 'METER', 'RECEPTACLE', 'ELECT', 'SERVICE', 'PLUMB', 'HOOD', 'FIRE SUPP', 'PYRO', 'RANGE', 'DAIRY', 'FUEL', 'ROOFTOP PACKAGE', 'CHANGE OUT']): return 'mechanical, electrical or fire'
    if 'EARLY START' in u or 'CHECK FINISH' in u: return 'administrative'
    return 'other'
PERMITS = []
for fo, d in HCB.items():
    for p in d['x'].get('permitInfo') or []:
        m, dd, y = p['issueDate'].split('/'); iso = f'{y}-{int(m):02d}-{int(dd):02d}'
        PERMITS.append(dict(building_ref=BYF[fo]['building_id'], site_address=BYF[fo]['site'], hcpa_folio=fo, issue_date=iso, permit_number=p['permitNum'], permit_type=p['permitType'], property_type=p['propertyType'], est_value=(p.get('estValue') or '').replace('$', '').replace(',', ''), description=re.sub(r'\s+', ' ', p['descr'].replace('\u00e2\u20ac\u201c', '-')).strip(), category=pcat(p['descr']), accela_search=p['permitUrl'], source_ref=SID['hcpa']))
PERMITS.sort(key=lambda r: (r['building_ref'], r['issue_date']))
with open(DS / 'hcpa-permits-village-2026-12-16.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(PERMITS[0].keys())); w.writeheader(); w.writerows(PERMITS)

# ---------- address points ----------
apts = []
for f_ in ADDR:
    p = f_['properties']
    if p['FULLNAME'] == 'E Davis Blvd' and 190 <= p['Add_Number'] <= 345:
        apts.append(dict(full_address=p['FULLADDRUNIT'].strip(), number=p['Add_Number'], unit=(p['UNITID'] or '').strip(), point_type=p['POINTTYPE'], placement=p['Placement'] or '', status=p['STATUS'], folio=(p['FOLIO'] or '').replace('.', '')[:10], lon=round(p['Long'], 7), lat=round(p['Lat'], 7), source_ref=SID['addr']))
apts.sort(key=lambda r: (r['number'], r['unit']))
with open(DS / 'city-address-points-village-2026-12-16.csv', 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(apts[0].keys())); w.writeheader(); w.writerows(apts)

# ---------- Street View metadata ----------
pano_asset = {a.get('repository_identifier'): a['id'] for a in CAT['assets'] if a.get('repository_identifier')}
new_pano = {}
for r in SV:
    pid = r.get('pano_id')
    if pid and pid not in pano_asset and pid not in new_pano:
        aid = nast(); new_pano[pid] = aid
        assets.append(dict(id=aid, asset_type='photograph', title=f"Google Street View panorama {pid} ({r['capture_date']})", creator='Google', date_as_cataloged=r['capture_date'], date_assessment='Capture month from the Street View Static API metadata endpoint (free).', source_refs=[EXIST['sv']], repository='Google Maps', repository_identifier=pid, url=f'https://www.google.com/maps/@?api=1&map_action=pano&pano={pid}', place_refs=[], rights_status='Google ToS: research reference only, not for reuse as textures', rights_statement='Metadata only. No imagery downloaded or committed.', in_repo=False, notes=f"Camera at {r['cam_lat']},{r['cam_lon']}. Architecture batch; angle and building in datasets/architecture/streetview-architecture-metadata-2026-12-16.csv."))
svcols = ['building_ref', 'site_address', 'angle', 'pano_id', 'asset_ref', 'capture_month', 'camera_lon', 'camera_lat', 'heading_to_building_deg', 'distance_to_centroid_m', 'query_lon', 'query_lat', 'snap_distance_m', 'rights']
with open(DS / 'streetview-architecture-metadata-2026-12-16.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(svcols)
    for r in SV:
        pid = r.get('pano_id')
        w.writerow([r['building_id'], r['site'], r['angle'], pid, pano_asset.get(pid) or new_pano.get(pid), r.get('capture_date'), r.get('cam_lon'), r.get('cam_lat'), r.get('heading_to_building_deg'), r.get('distance_to_centroid_m'), r['query_lon'], r['query_lat'], r.get('snap_distance_m'), 'Google ToS: research reference only, not for reuse as textures'])

# ---------- aerial assets ----------
img = DS / 'aerials'; img.mkdir(exist_ok=True)
shutil.copy(WORK / 'a1938_village.png', img / '1938-39-village-usda-mosaic-crop.png')
sha = hashlib.sha256(open(img / '1938-39-village-usda-mosaic-crop.png', 'rb').read()).hexdigest()
a38 = nast()
assets.append(dict(id=a38, asset_type='photograph', title='Village area in the 1938-39 USDA aerial mosaic (Hillsborough County HC_Aerials1938_WGS), 900 px crop', creator='U.S. Department of Agriculture; mosaic by Hillsborough County', date_as_cataloged='1938-11/1939-01', date_assessment='Flight window from the county service description (November 1938 to January 1939). The exact frame date for the Village is not given.', source_refs=[SID['a38']], repository='Hillsborough County GIS', repository_identifier='HC_Aerials1938_WGS exportImage bbox -82.4552,27.9245,-82.4515,27.9282 (EPSG:4326), 900x900, EPSG:3857', url='https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/HC_Aerials1938_WGS/ImageServer', place_refs=['plc-0004'], rights_status='public_domain', rights_statement='USDA aerial photography, U.S. Government work. County mosaic, georeferenced; attribution kept.', local_copy={'path': 'research/datasets/architecture/aerials/1938-39-village-usda-mosaic-crop.png', 'sha256': sha, 'in_repo': True}, in_repo=True, notes='Image bbox in EPSG:4326 as above, rendered in EPSG:3857. Only the Bay Isle Building stands in the Village blocks; every other Village parcel is open ground.'))
AER = [('1938-11/1939-01', 'USDA via Hillsborough County mosaic', SID['a38'], 'public_domain', 'examined; crop committed', 'https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/HC_Aerials1938_WGS/ImageServer', '2.5 ft mosaic pixel', a38)]
UFL = {'1938': ['00022', '00001', '00002', '00003', '00004', '00005'], '1939': ['00006'], '1947': ['00007'], '1948': ['00023', '00008', '00009', '00010', '00011'], '1957': ['00030', '00012', '00013', '00014', '00015', '00016'], '1968': ['00031', '00017', '00018', '00019', '00020'], '1969': ['00029'], '1982': ['00028'], '1984': ['00027'], '1990': ['00024', '00025', '00026']}
for y, items in UFL.items():
    aid = nast()
    assets.append(dict(id=aid, asset_type='photograph', title=f'UF Aerial Photography: Florida, Hillsborough County {y} flight (frames over Davis Islands not yet located)', creator='Federal flight (USDA or other agency); UF Map & Imagery Library', date_as_cataloged=y, date_assessment='Year from the UF flight list.', source_refs=[SID['uf']], repository='University of Florida Digital Collections', repository_identifier='UF00071755/' + ','.join(items), url=f'https://ufdc.ufl.edu/UF00071755/{items[0]}', place_refs=['plc-0004'], rights_status='public_domain_candidate', rights_statement='Federal photography; confirm UF rights statement per flight before download. Nothing downloaded.', in_repo=False))
    AER.append((y, 'UF Aerial Photography: Florida', SID['uf'], 'public_domain_candidate', 'identified; frame not located', f'https://ufdc.ufl.edu/UF00071755/{items[0]}', 'about 1:20,000 (typical USDA county flights; check index)', aid))
for y, svc, px in [('2013', 'HC_Aerials_2013_WGS', 0.23), ('2014', 'HC_Aerials_2014_WGS', 0.15), ('2016', 'HC_Aerials_2016_WGS', 0.15), ('2017', 'HC_Aerials_2017_WGS_AUX', 0.15), ('2018', 'HC_Aerials_2018_web', 0.15), ('2020', 'HC_Aerial_2020_WGS', 0.15), ('2022', 'HC_Aerials_2022_WGS', 0.08), ('2023', 'HC_Aerials_2023_WGS', 0.08)]:
    aid = nast(); url = f'https://maps.hillsboroughcounty.org/arcgis/rest/services/Aerials/{svc}/ImageServer'
    assets.append(dict(id=aid, asset_type='photograph', title=f'Hillsborough County orthoimagery {y} ({svc})', creator='Hillsborough County' + (' / Pictometry International' if y == '2023' else ''), date_as_cataloged=y, date_assessment='Year from the service name; flight months not read.', source_refs=[SID['acty']], repository='Hillsborough County GIS', repository_identifier=svc, url=url, place_refs=['plc-0004'], rights_status='county imagery; reuse terms not stated' + ('; Pictometry licensed' if y == '2023' else ''), rights_statement='Link only. Nothing downloaded into Git.', in_repo=False))
    AER.append((y, 'Hillsborough County orthoimagery', SID['acty'], 'county imagery; reuse terms not stated', 'identified; metadata read', url, f'{px} m pixel', aid))
for y, nm, sref, rights, st, url, sc in [('1940s-1990s', 'FDOT APLUS statewide flights', SID['aplus'], 'Florida public record', 'identified; needs browser app', 'https://fdotwww.blob.core.windows.net/sitefinity/docs/default-source/co-gis/aplus/', 'varies'),
                                         ('1940s-1990s', 'USGS EROS Aerial Photo Single Frames', SID['ee'], 'public domain', 'identified; EarthExplorer login needed', 'https://earthexplorer.usgs.gov/', 'varies'),
                                         ('1926-1958', 'Burgert Brothers obliques and aerials (HCPLC, USF)', 'src-0012', 'public domain per HCPLC for Burgert items already catalogued', 'partly catalogued in earlier batches (ast-0013 to ast-0034)', 'https://digitalcommons.usf.edu/burgert/249/', 'oblique')]:
    AER.append((y, nm, sref, rights, st, url, sc, ''))
with open(DS / 'aerial-index.csv', 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['years', 'series', 'source_ref', 'rights_status', 'status', 'link', 'scale_or_resolution', 'asset_ref'])
    for r in AER: w.writerow(r)

# ---------- dataset assets ----------
for title, path in [('City footprints for the 18 Village buildings (GeoJSON)', 'research/datasets/architecture/village-footprints-city-2026.geojson'), ('Lidar-derived roof heights per Village building, 2007 and 2025 epochs (CSV)', 'research/datasets/architecture/village-lidar-heights.csv')]:
    assets.append(dict(id=nast(), asset_type='dataset', title=title, creator=BY, date_as_cataloged=TODAY, date_assessment='Produced in this batch.', source_refs=[SID['fp']] if 'footprint' in title.lower() else [SID['l07'], SID['l25']], repository='GitHub Belfiore/thedavisislandsproject.com', url=path, place_refs=['plc-0004'], rights_status='research compilation; underlying public data', rights_statement='Derived from public-domain or public-record data.', local_copy={'path': path, 'in_repo': True}, in_repo=True))
json.dump(dict(SID=SID, new_pano=new_pano, a38=a38), open(WORK / 'build_state_partial.json', 'w'))
exec(open(Path(__file__).with_name('build_architecture_part2.py')).read())
