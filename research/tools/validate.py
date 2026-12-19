#!/usr/bin/env python3
"""Validate the research catalogs and GeoJSON in research/.

Checks: JSON parses (all catalogs, including commercial units, businesses,
occupancies and parcels, plus topic packages under research/<topic>/catalog/,
for example research/auction/catalog/); JSON Schema (if the jsonschema package is installed);
id format and uniqueness; every reference resolves; conflict ids exist in
reports/conflicts.md; date order (end is exclusive); GeoJSON ring closure,
lon/lat order and a Tampa Bay bounding box. Exit code 1 on any error.
Usage: python3 research/tools/validate.py
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOGS = {"source": "sources", "claim": "claims", "asset": "assets", "place": "places",
            "building": "buildings", "event": "events", "person": "people", "organization": "organizations",
            "commercial-unit": "commercial-units", "business": "businesses", "occupancy": "occupancies",
            "parcel": "parcels", "building-state": "building-states"}
PREFIX = {"source": "src", "claim": "clm", "asset": "ast", "place": "plc", "building": "bld",
          "event": "evt", "person": "per", "organization": "org",
          "commercial-unit": "unt", "business": "biz", "occupancy": "occ", "parcel": "par",
          "building-state": "bst"}
errors, warnings = [], []

def err(m): errors.append(m)

def load(p):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        err(f"{p}: {e}"); return None

try:
    import jsonschema
except ImportError:
    jsonschema = None
    warnings.append("jsonschema not installed: schema checks skipped")

# Topic packages (ADR-0010) keep their own catalog folder with the same file names
# and schemas, so parallel research branches do not edit the shared arrays.
CATALOG_DIRS = [ROOT / "catalog"] + sorted(p for p in ROOT.rglob("catalog") if p.is_dir() and p != ROOT / "catalog")

data, ids = {}, {}
for kind, name in CATALOGS.items():
    rows = []
    for d in CATALOG_DIRS:
        f = d / f"{name}.json"
        if f.exists():
            rows += load(f) or []
    data[kind] = rows
    if jsonschema:
        schema = load(ROOT / "schemas" / f"{kind}.schema.json")
        for e in jsonschema.Draft202012Validator(schema).iter_errors(rows):
            err(f"{name}.json schema: {list(e.path)} {e.message}")
    for r in rows:
        i = r.get("id", "")
        if not re.fullmatch(PREFIX[kind] + r"-\d{4,}", i):
            err(f"{name}.json: bad id {i!r}")
        if i in ids:
            err(f"duplicate id {i}")
        ids[i] = kind

conf_text = (ROOT / "reports" / "conflicts.md").read_text(encoding="utf-8") if (ROOT / "reports" / "conflicts.md").exists() else ""
cfl_ids = set(re.findall(r"^#+\s*(cfl-\d{4})", conf_text, re.M))

def walk_refs(obj, owner):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in ("source_refs", "place_refs", "claim_refs", "attested_in", "parcel_refs", "asset_refs", "building_refs") and isinstance(v, list):
                for ref in v:
                    if ref not in ids:
                        err(f"{owner}: {k} -> missing {ref}")
            elif k in ("building_ref", "business_ref", "unit_ref", "organization_ref", "asset_ref", "source_ref", "place_ref", "section_ref") and isinstance(v, str):
                if v not in ids:
                    err(f"{owner}: {k} -> missing {v}")
            elif k == "conflict_refs":
                for ref in v:
                    if ref not in cfl_ids:
                        err(f"{owner}: conflict {ref} not in reports/conflicts.md")
            else:
                walk_refs(v, owner)
    elif isinstance(obj, list):
        for v in obj:
            walk_refs(v, owner)

def key(d):
    parts = (d.split("-") + ["01", "01"])[:3]
    return tuple(int(p) for p in parts)

for kind, rows in data.items():
    for r in rows:
        walk_refs(r, r.get("id"))
        if kind == "claim" and r.get("subject") not in ids:
            err(f"{r['id']}: subject {r.get('subject')} missing")
        s, e = r.get("start") or r.get("valid_from"), r.get("end") or r.get("valid_to")
        ex = r.get("existence") or {}
        s, e = s or ex.get("start"), e or ex.get("end")
        if s and e and key(e) <= key(s):
            err(f"{r['id']}: end {e} not after start {s} (end is exclusive)")
        prec = r.get("precision") or ex.get("precision")
        if prec == "unknown" and (r.get("start") or r.get("end")):
            err(f"{r['id']}: precision unknown but bounds given")

BBOX = (-82.60, 27.80, -82.30, 28.05)
for gj in sorted((ROOT / "geography").rglob("*.geojson")):
    fc = load(gj)
    if not fc:
        continue
    for f in fc.get("features", []):
        g = f.get("geometry") or {}
        polys = [g["coordinates"]] if g.get("type") == "Polygon" else g.get("coordinates", []) if g.get("type") == "MultiPolygon" else []
        for poly in polys:
            for ring in poly:
                if ring[0] != ring[-1]:
                    err(f"{gj.name}: open ring")
                for x, y in ring:
                    if not (BBOX[0] <= x <= BBOX[2] and BBOX[1] <= y <= BBOX[3]):
                        err(f"{gj.name}: coordinate outside Tampa Bay box or axis swapped: {x},{y}"); break
        props = f.get("properties", {})
        walk_refs(props, f"{gj.name}:{f.get('id')}")
        if "predevelopment" in str(gj) and jsonschema:
            for e in jsonschema.Draft202012Validator(load(ROOT / "schemas" / "geofeature.schema.json")).iter_errors(props):
                err(f"{gj.name}:{f.get('id')}: {e.message}")

for r in data.get("occupancy", []):
    a, b = r.get("first_observed"), r.get("last_observed")
    if a and b and key(b) < key(a):
        err(f"{r['id']}: last_observed before first_observed")
    u = next((x for x in data.get("commercial-unit", []) if x["id"] == r.get("unit_ref")), None)
    if u and u["building_ref"] != r["building_ref"]:
        err(f"{r['id']}: unit {r['unit_ref']} is not in {r['building_ref']}")

counts = {k: len(v) for k, v in data.items()}
print(json.dumps({"counts": counts, "conflicts_registered": len(cfl_ids), "errors": len(errors), "warnings": warnings}, indent=1))
for m in errors[:200]:
    print("ERROR", m)
sys.exit(1 if errors else 0)
