#!/usr/bin/env python3
"""Build the Village media index (batch 92xx).

Reads the research catalogs (every */catalog/assets.json), the occupancy timeline, the photo
coverage file, building states, the change timeline, Street View metadata and the lot build-out
table, and writes for each of the 18 Village buildings: a display title, a recommended main
photo, a chronological gallery and a business media map.

Outputs (research/datasets/village-media/):
  village-media-index.json   one record per building
  village-media-items.csv    one row per building x media item (flat copy for review)

Usage: python3 research/tools/media/build_village_media_index.py [--check-urls]
--check-urls sends a HEAD/GET to every image URL marked displayable and fails on non-200.
No image is downloaded into the repo. Street View items carry pano ids only.
"""
import csv, json, re, sys, subprocess
from pathlib import Path

R = Path(__file__).resolve().parents[2]
OUT = R / "datasets" / "village-media"
SCOPE = ["bld-0005"] + ["bld-%04d" % i for i in range(18, 35)]
AS_OF = "2026-12-17"

def jl(p): return json.loads((R / p).read_text(encoding="utf-8"))
def tab(p): return list(csv.DictReader(open(R / p, encoding="utf-8")))
def ids(v, pre): return re.findall(pre + r"-\d+", v or "")

assets = {}
for f in [R / "catalog" / "assets.json"] + sorted(R.glob("*/catalog/assets.json")):
    for a in json.loads(f.read_text(encoding="utf-8")):
        assets[a["id"]] = a
occs = {o["id"]: o for o in jl("catalog/occupancies.json") if o.get("building_ref") in SCOPE}
biz = {b["id"]: b for b in jl("catalog/businesses.json")}
timeline = {r["occ_id"]: r for r in tab("archive/village-occupancy-timeline.csv") if r["building_id"] in SCOPE}
titles = {r["building_id"]: r for r in tab("datasets/village-media/village-display-titles.csv")}
sv_main = {r["building_id"]: r for r in tab("datasets/village-media/village-main-photo-streetview-2026-12-17.csv")}
metrics = {r["building_ref"]: r for r in tab("datasets/architecture/village-building-metrics.csv")}

def years(o):
    t = timeline.get(o["id"], {})
    s = (t.get("start") or o.get("first_observed") or "")[:4]
    e = (t.get("end") or o.get("last_observed") or "")[:4]
    if "open_as_of" in t.get("end_type", ""): e = "2026"
    return s or "0000", e or s or "9999"

def within(o, date):
    y = (date or "")[:4]
    if not y.isdigit(): return False
    s, e = years(o)
    return s <= y <= e

# links[(building, asset)] = {"occ": set(), "basis": set()}
links = {}
def link(b, a, occ=None, basis=""):
    if b not in SCOPE or a not in assets: return
    L = links.setdefault((b, a), {"occ": set(), "era": set(), "basis": set()})
    if occ: L["occ"].add(occ)
    if basis: L["basis"].add(basis)

for oid, t in timeline.items():
    for a in ids(t["photo_assets"], "ast"): link(t["building_id"], a, oid, "occupancy timeline")
for oid, o in occs.items():
    for obs in o.get("observations", []):
        if obs.get("asset_ref"): link(o["building_ref"], obs["asset_ref"], oid, "occupancy observation")
for r in tab("archive/village-photo-coverage.csv"):
    mine = [o for o in occs.values() if o["business_ref"] == r["business_id"]]
    for a in ids(r["photo_assets"], "ast"):
        d = assets.get(a, {}).get("date_as_cataloged")
        for o in mine:
            if (d and within(o, d)) or (not d and len(mine) == 1):
                link(o["building_ref"], a, o["id"], "photo coverage file")
for s in jl("architecture/catalog/building-states.json"):
    for at in s.get("attributes", {}).values():
        for a in at.get("asset_refs", []) or []: link(s["building_ref"], a, None, "building state " + s["id"])
for c in tab("datasets/architecture/village-building-change-timeline.csv"):
    if c.get("record_ref", "").startswith("ast-"): link(c["building_ref"], c["record_ref"], None, "change timeline")
heading = {}
for r in tab("datasets/architecture/streetview-architecture-metadata-2026-12-16.csv"):
    link(r["building_ref"], r["asset_ref"], None, "Street View " + r["angle"])
    heading.setdefault((r["building_ref"], r["asset_ref"]), (r["angle"], float(r["heading_to_building_deg"]), r["pano_id"]))
for a in assets.values():
    for b in a.get("building_refs", []) or []:
        link(b, a["id"], None, "batch 92xx review")
        for o in a.get("occupancy_refs", []) or []: link(b, a["id"], o, "batch 92xx review")

USF = {2939: 1940, 2972: 1973, 2978: 1979, 2979: 1980, 2980: 1981, 2982: 1983, 2988: 1989}
def usf_pages(url):
    m = re.match(r"https://digitalcommons\.usf\.edu/gandy_street/(\d+)/?$", url or "")
    if not m: return None
    n = int(m.group(1))
    if n in USF: return USF[n], n
    if n in USF.values(): return n, [k for k, v in USF.items() if v == n][0]
    return None

OPEN = ("public_domain", "CC BY 3.0", "CC BY 4.0", "CC BY 2.0", "CC0")
def media(a):
    url, r = a.get("url", ""), a.get("rights_status", "")
    pano = re.search(r"pano=([^&]+)", url)
    if pano: return {"display_class": "streetview_live", "pano_id": pano.group(1), "record_url": url, "image_url": None}
    m = re.match(r"https://digitalcollections\.hcplc\.org/digital/collection/(p15391coll1)/id/(\d+)", url)
    if m:
        img = "https://digitalcollections.hcplc.org/iiif/2/%s:%s/full/1200,/0/default.jpg" % m.groups()
        return {"display_class": "open" if r in OPEN else "credited_link", "record_url": url, "image_url": img}
    pg = usf_pages(url)
    if pg:
        return {"display_class": "open" if r in OPEN else "credited_link", "record_url": "https://digitalcommons.usf.edu/gandy_street/%d" % pg[0], "image_url": "https://digitalcommons.usf.edu/gandy_street/%d/preview.jpg" % pg[1]}
    if a.get("preview_url"):
        return {"display_class": "open" if r in OPEN else "credited_link", "record_url": url, "image_url": a["preview_url"]}
    direct = re.search(r"\.(jpe?g|png|webp)(\?|$)", url, re.I)
    return {"display_class": "credited_link", "record_url": url, "image_url": url if direct else None}

def credit(a):
    m = re.search(r'Credit(?: line)?: "?([^"]+?)"?\.?$', a.get("rights_statement", "") or "")
    if m: return m.group(1).strip().rstrip(".")
    c = a.get("creator") or ""
    rep = a.get("repository") or ""
    if "hcplc" in (a.get("url") or ""): return "Burgert Brothers. Courtesy, Tampa-Hillsborough County Public Library System"
    if "gandy" in (a.get("url") or "") and a.get("rights_status") == "CC BY 3.0": return "George Skip Gandy IV, Gandy Photographs, University of South Florida Libraries (CC BY 3.0)"
    if "google.com/maps" in (a.get("url") or ""): return "Google Street View" + (" (user-contributed photo)" if "user-contributed" in a.get("title", "") else "")
    return ", ".join(x for x in [c, rep] if x)

def category(a, L):
    role = a.get("media_role")
    if role: return role
    t = (a.get("title") or "").lower()
    if "google.com/maps" in (a.get("url") or ""): return "street_view"
    if "under construction" in t or "construction" in t: return "construction"
    if "interior" in t or "dining room" in t: return "interior"
    if a.get("asset_type") == "video": return "video"
    if L["occ"]: return "business_storefront"
    return "building_history"

def sort_date(d):
    d = (d or "").strip()
    m = re.match(r"(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?", d)
    if not m: return "9999"
    y, mo, da = m.group(1), m.group(2) or "", m.group(3) or ""
    if re.match(r"\d{4}s$", d): return y + "-00"
    return "-".join(x for x in [y, mo, da] if x)

def date_label(a):
    d = a.get("date_as_cataloged") or ""
    if not d: return "undated"
    if re.match(r"\d{4}s$", d): return d
    approx = re.search(r"circa|approximate|about", a.get("date_assessment", "") or "", re.I)
    months = ["January","February","March","April","May","June","July","August","September","October","November","December"]
    m = re.match(r"(\d{4})-(\d{2})-(\d{2})$", d)
    if m: return "%d %s %s" % (int(m.group(3)), months[int(m.group(2)) - 1], m.group(1))
    m = re.match(r"(\d{4})-(\d{2})$", d)
    if m: return "%s %s" % (months[int(m.group(2)) - 1], m.group(1))
    m = re.match(r"(\d{4})-(\d{2})/(\d{4})-(\d{2})$", d)
    if m: return "%s %s to %s %s" % (months[int(m.group(2)) - 1], m.group(1), months[int(m.group(4)) - 1], m.group(3))
    return ("about " if approx else "") + d

def era(b, date):
    return sorted(o["id"] for o in occs.values() if o["building_ref"] == b and within(o, date))

lots = {}
for r in tab("datasets/timeline/lot-buildout.csv"):
    for b in ids(r["bld_refs"], "bld"):
        if b in SCOPE: lots[b] = r
AERIAL = [("1938", "ast-3240", "1938-11"), ("1957", "ast-4204", "1957-03-23"), ("1965", "ast-5201", "1965-10-27"), ("1976", "ast-5239", "1976"), ("1982", "ast-4206", "1982-01-12"), ("1984", "ast-5258", "1984"), ("1995", "ast-5290", "1995")]
AERIAL_IDS = {x[1] for x in AERIAL}
STATUS = {"vacant": "lot open, no building", "built": "building present", "unclear": "lot status unclear"}

index, flat = [], []
for b in SCOPE:
    t, m = titles[b], metrics[b]
    items = []
    for (bb, aid), L in links.items():
        if bb != b or aid in AERIAL_IDS: continue
        a = assets[aid]
        md = media(a)
        it = {"asset_id": aid, "sort_date": sort_date(a.get("date_as_cataloged")), "date_label": date_label(a),
              "caption": a.get("title", ""), "category": category(a, L),
              "occupancy_ids": sorted(L["occ"]), "era_occupancy_ids": [o for o in era(b, a.get("date_as_cataloged") or "") if o not in L["occ"]],
              "rights_status": a.get("rights_status", ""), "displayable": md["display_class"] == "open",
              "credit": credit(a), "url": md["record_url"], "link_basis": sorted(L["basis"])}
        it.update({k: v for k, v in md.items() if k not in ("record_url",)})
        if md["display_class"] == "streetview_live":
            h = heading.get((b, aid))
            it["streetview"] = {"pano_id": md["pano_id"], "heading": h[1] if h else None, "pitch": 5, "fov": 80, "angle": h[0] if h else None,
                                "capture_month": a.get("date_as_cataloged"), "heading_basis": "computed from camera to footprint centroid; facade not visually checked" if h else "no heading computed for this building"}
        items.append(it)
    lot = lots.get(b)
    for yr, aid, d in AERIAL:
        a = assets.get(aid)
        if not a: continue
        st = lot["status_" + yr] if lot else ""
        if not lot and b != "bld-0005": continue
        cap = "%s aerial: %s" % (yr, STATUS.get(st, "Bay Isle Building in frame; lot not modelled") if lot else "Bay Isle Building in frame (standing since 1926); lot not modelled")
        if lot: cap += " (lot model, %s confidence)" % lot["confidence_" + yr]
        items.append({"asset_id": aid, "sort_date": d, "date_label": yr, "caption": cap,
                      "category": "pre_building_aerial" if st == "vacant" else "aerial", "occupancy_ids": [], "era_occupancy_ids": era(b, yr),
                      "rights_status": a.get("rights_status", ""), "displayable": False,
                      "display_class": "aerial_crop_pending" if a.get("rights_status") == "public_domain" else "restricted_reference",
                      "credit": a.get("creator") or a.get("repository") or "", "url": a.get("url", ""), "image_url": None,
                      "link_basis": ["lot build-out " + yr] if lot else ["frame covers the whole island"],
                      "notes": "Public domain frame in R2 (private bucket); needs a per-lot crop served publicly." if a.get("rights_status") == "public_domain" else "FDOT frame; reuse terms pending (A5201). Do not display."})
    items.sort(key=lambda i: (i["sort_date"], i["asset_id"]))
    for n, i in enumerate(items, 1): i["order"] = n
    bm = {}
    for o in sorted(occs.values(), key=lambda o: years(o)):
        if o["building_ref"] != b: continue
        dep = [i["asset_id"] for i in items if o["id"] in i["occupancy_ids"]]
        er = [i["asset_id"] for i in items if o["id"] in i["era_occupancy_ids"] and i["category"] in ("street_view", "present_day", "streetscape")]
        bm[o["id"]] = {"business_id": o["business_ref"], "business": biz.get(o["business_ref"], {}).get("name", ""), "years": "-".join(years(o)),
                       "depicts": dep, "on_record_at_capture": er}
    main = None
    if t.get("main_asset_id"):
        it = next(i for i in items if i["asset_id"] == t["main_asset_id"])
        main = {"type": "archival_photo" if it["displayable"] else "credited_link", "asset_id": it["asset_id"], "image_url": it.get("image_url"), "url": it["url"], "credit": it["credit"], "date_label": it["date_label"], "caption": it["caption"], "rights_status": it["rights_status"]}
    s = sv_main[b]
    sv = {"type": "streetview_live", "pano_id": s["pano_id"], "heading": float(s["heading_deg"]), "pitch": float(s["pitch_deg"]), "fov": float(s["fov_deg"]),
          "capture_month": s["capture_month"], "asset_id": s["asset_ref"] or None, "camera_lat": float(s["camera_lat"]), "camera_lon": float(s["camera_lon"]),
          "credit": "Google Street View", "verification": s["verification"]}
    index.append({"building_id": b, "address": m["site_address"], "address_range": t["address_range"], "display_title": t["display_title"],
                  "title_name": t["title_name"], "title_basis": t["title_basis"], "title_evidence_class": t["evidence_class"], "other_names": [x for x in t["other_names"].split(";") if x],
                  "recommended_main_photo": main or sv, "streetview_fallback": sv,
                  "counts": {"items": len(items), "displayable_open": sum(i["displayable"] for i in items), "credited_link": sum(i["display_class"] == "credited_link" for i in items),
                             "street_view": sum(i["display_class"] == "streetview_live" for i in items), "aerial": sum(i["category"] in ("aerial", "pre_building_aerial") for i in items)},
                  "chronological_gallery": items, "business_media_map": bm})
    for i in items:
        flat.append({"building_id": b, "display_title": t["display_title"], "order": i["order"], "sort_date": i["sort_date"], "date_label": i["date_label"], "asset_id": i["asset_id"],
                     "category": i["category"], "display_class": i["display_class"], "occupancy_ids": ";".join(i["occupancy_ids"]), "era_occupancy_ids": ";".join(i["era_occupancy_ids"]),
                     "rights_status": i["rights_status"], "credit": i["credit"], "url": i["url"], "image_url": i.get("image_url") or "", "caption": i["caption"]})

# Village-wide street views that are not tied to one building.
streets = []
for a in assets.values():
    if a.get("media_role") == "streetscape" and not a.get("building_refs"):
        md = media(a)
        streets.append({"asset_id": a["id"], "sort_date": sort_date(a.get("date_as_cataloged")), "date_label": date_label(a), "caption": a["title"],
                        "category": "streetscape", "rights_status": a["rights_status"], "displayable": md["display_class"] == "open", "display_class": md["display_class"],
                        "credit": credit(a), "url": md["record_url"], "image_url": md.get("image_url")})
streets.sort(key=lambda i: (i["sort_date"], i["asset_id"]))

if "--check-urls" in sys.argv:
    bad = []
    urls = sorted({i["image_url"] for r in index for i in r["chronological_gallery"] if i["displayable"] and i.get("image_url")} | {i["image_url"] for i in streets if i["displayable"] and i.get("image_url")} |
                  {r["recommended_main_photo"].get("image_url") for r in index if r["recommended_main_photo"].get("image_url")})
    for u in urls:
        code = subprocess.run(["curl", "-s", "-o", "/dev/null", "-L", "--max-time", "40", "-A", "Mozilla/5.0", "-w", "%{http_code}", u], capture_output=True, text=True).stdout
        if code != "200": bad.append((u, code))
    print("checked", len(urls), "image URLs; failures", len(bad))
    for u, c in bad: print("  ", c, u)
    if bad: sys.exit(1)

OUT.mkdir(parents=True, exist_ok=True)
(OUT / "village-media-index.json").write_text(json.dumps({"as_of": AS_OF, "batch": "92xx", "schema_note": "See datasets/village-media/README.md", "buildings": index, "village_streetscape": streets}, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
with open(OUT / "village-media-items.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=list(flat[0])); w.writeheader(); w.writerows(flat)
print("buildings", len(index), "items", len(flat))
for r in index:
    c = r["counts"]; print(r["building_id"], r["display_title"][:52].ljust(52), c, "main:", r["recommended_main_photo"]["type"])
