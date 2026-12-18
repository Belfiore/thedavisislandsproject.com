#!/usr/bin/env python3
"""Build enriched Davis Islands property parcel, sales, and market-insight datasets (Batch 96xx).

Privacy: Strips all living owner, grantor, grantee, and mailing-address fields.
Evidence: Preserves exact HCPA values and flags geometric/modeled attributes transparently.
"""
import csv
import json
import math
import os
import re
import statistics
from collections import defaultdict
from datetime import datetime

from shapely.geometry import Polygon, shape
from shapely.ops import unary_union

ROOT = "/workspace/davis-islands/repo-96xx"
PROP_DIR = os.path.join(ROOT, "research/datasets/property")
VALS_CSV = os.path.join(PROP_DIR, "hcpa-values-davis-islands-2026-12-16.csv")
SALES_BASE_CSV = os.path.join(PROP_DIR, "hcpa-sales-history-davis-islands-2026-09-18.csv")
Q4_SALES_JSON = "/workspace/davis-islands/work/q4_2026_sales.json"
CPI_CSV = os.path.join(PROP_DIR, "cpi-u-annual-1924-2026.csv")
PARCELS_GJ = os.path.join(ROOT, "research/datasets/timeline/geometry/parcels-2026-wgs84.geojson")
ATLAS_JSON = os.path.join(ROOT, "public/atlas.json")
FLOOD_CSV = os.path.join(ROOT, "research/datasets/storms/flood-model/parcel-flood-estimates-helene.csv")
DEMOS_CSV = os.path.join(ROOT, "research/datasets/storms/demolitions/post-helene-demolitions-by-parcel.csv")
DP_CSV = os.path.join(ROOT, "research/datasets/dp-davis-houses/dp-davis-houses.csv")

WATERFRONT_THRESHOLD_M = 12.0


def to_float(v, default=0.0):
    if v is None or v == "":
        return default
    try:
        return float(v)
    except ValueError:
        return default


def to_int(v, default=None):
    if v is None or v == "":
        return default
    try:
        f = float(v)
        return int(round(f)) if f > 0 else default
    except ValueError:
        return default


def parse_street_name(addr):
    if not addr:
        return ""
    s = addr.strip()
    m = re.match(r"^\d+[A-Za-z]?\s+(.+)$", s)
    if not m:
        return s
    rest = m.group(1).strip()
    rest = re.sub(r"\s+(?:1/2|#\S+|UNIT\s+\S+|APT\s+\S+|STE\s+\S+|[A-Z])$", "", rest, flags=re.I)
    rest = re.sub(r"\bAv$", "Ave", rest)
    return rest.strip()


def era_cohort(yr):
    if not yr or yr < 1900:
        return "Unimproved / Unknown"
    if yr <= 1929:
        return "1924-1929 Davis Era"
    if yr <= 1949:
        return "1930-1949 Pre-War & Post-War"
    if yr <= 1969:
        return "1950-1969 Mid-Century"
    if yr <= 1999:
        return "1970-1999 Late 20th Century"
    if yr <= 2019:
        return "2000-2019 Early 21st Century"
    return "2020-2026 New Build"


def median_safe(vals):
    vals = [v for v in vals if v is not None]
    return round(statistics.median(vals), 2) if vals else None


def mean_safe(vals):
    vals = [v for v in vals if v is not None]
    return round(statistics.mean(vals), 2) if vals else None


def compute_waterfront_distances():
    LAT0 = 27.925
    COS_LAT = math.cos(math.radians(LAT0))
    M_PER_DEG_LAT = 110820.0
    M_PER_DEG_LON = 111320.0 * COS_LAT

    def pt_m(pt):
        return ((pt[0] + 82.455) * M_PER_DEG_LON, (pt[1] - LAT0) * M_PER_DEG_LAT)

    def to_m_coords(coords):
        if isinstance(coords[0], (int, float)):
            return pt_m(coords)
        return [to_m_coords(c) for c in coords]

    atlas = json.load(open(ATLAS_JSON, encoding="utf-8"))
    land = unary_union([Polygon([pt_m(p) for p in ring]).buffer(0) for ring in atlas["land"]])
    shoreline = land.boundary

    gj = json.load(open(PARCELS_GJ, encoding="utf-8"))
    dists = {}
    for f in gj["features"]:
        pid = str(f["properties"]["parcel_id"])
        poly = shape({"type": f["geometry"]["type"], "coordinates": to_m_coords(f["geometry"]["coordinates"])}).buffer(0)
        dists[pid] = round(poly.distance(shoreline), 2)
    return dists


def load_cpi():
    cpi = {}
    with open(CPI_CSV, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            cpi[int(r["year"])] = {
                "cpi": float(r["cpi_u_annual_avg"]),
                "mult": float(r["multiplier_to_2026"]),
            }
    return cpi


def main():
    cpi = load_cpi()
    wf_dists = compute_waterfront_distances()

    flood_map = {}
    with open(FLOOD_CSV, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            flood_map[r["folio"]] = {
                "depth_ft": to_float(r.get("depth_ft_median_ground_eastbay_peak"), None),
                "ground_ft": to_float(r.get("ground_ft_median"), None),
                "flooded_share": to_float(r.get("flooded_share_eastbay_peak"), None),
            }

    demo_map = {}
    with open(DEMOS_CSV, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            demo_map[r["folio"]] = {
                "permit": r.get("first_demolition_permit", ""),
                "date": r.get("first_demolition_issue_date", ""),
                "demolition_class": r.get("demolition_class", ""),
            }

    dp_map = {}
    with open(DP_CSV, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            fo = (r.get("hcpa_folio") or "").strip()
            if fo:
                dp_map[fo] = {
                    "building_id": r.get("building_id", ""),
                    "tier": r.get("evidence_tier", ""),
                    "name": r.get("name", ""),
                }

    vals_rows = list(csv.DictReader(open(VALS_CSV, newline="", encoding="utf-8")))
    parcel_lookup = {r["folio"]: r for r in vals_rows}

    base_sales = list(csv.DictReader(open(SALES_BASE_CSV, newline="", encoding="utf-8")))
    q4_sales = json.load(open(Q4_SALES_JSON, encoding="utf-8")) if os.path.exists(Q4_SALES_JSON) else []

    seen = set()
    merged_sales = []
    for s in base_sales:
        key = (s["folio"], s["sale_date"], round(to_float(s["sale_amount"]), 2), s.get("doc_num", "").strip())
        if key in seen:
            continue
        seen.add(key)
        s["source_extract"] = "hcpa-sales-2026-09-18"
        merged_sales.append(s)

    added_q4 = 0
    for s in q4_sales:
        key = (s["folio"], s["sale_date"], round(to_float(s["sale_amount"]), 2), s.get("doc_num", "").strip())
        key_nodoc = (s["folio"], s["sale_date"], round(to_float(s["sale_amount"]), 2), "")
        if key in seen or key_nodoc in seen:
            continue
        seen.add(key)
        s["source_extract"] = "hcpa-parceldata-2026-12-17"
        merged_sales.append(s)
        added_q4 += 1

    merged_sales.sort(key=lambda x: (x["sale_date"], x["folio"], to_float(x["sale_amount"])))

    sales_by_folio = defaultdict(list)
    q_sales_by_folio = defaultdict(list)
    enriched_sales = []

    for s in merged_sales:
        fo = s["folio"]
        p = parcel_lookup.get(fo, {})
        sd = s["sale_date"]
        yr = int(sd[:4]) if sd and len(sd) >= 4 else None
        amt = to_float(s["sale_amount"])
        qual = (s.get("qualified") or "").strip().upper()
        is_al = (qual == "Q" and amt >= 1000.0)
        mult = cpi[yr]["mult"] if yr in cpi else None
        cpi_amt = round(amt * mult, 2) if (mult is not None and amt > 0) else None

        yb = to_int(p.get("year_built_act"))
        sqft = to_float(p.get("heated_area_sqft"), 0.0)
        vi = (s.get("vacant_improved") or "").strip().upper()
        ppsf = None
        if is_al and vi == "I" and yb and yr and yb <= yr and sqft >= 400:
            ppsf = round(amt / sqft, 2)

        dist_m = wf_dists.get(fo)
        wf_cls = "bayfront_or_canal" if (dist_m is not None and dist_m <= WATERFRONT_THRESHOLD_M) else "interior"
        addr = s.get("site_addr") or p.get("site_addr") or ""
        sname = parse_street_name(addr)

        rec = {
            "folio": fo,
            "site_addr": addr,
            "street_name": sname,
            "land_use_group": p.get("land_use_group", ""),
            "waterfront_class": wf_cls,
            "sale_date": sd,
            "sale_year": yr,
            "sale_amount": round(amt, 2),
            "cpi_adjusted_2026_usd": cpi_amt,
            "qualified": qual,
            "is_arms_length": is_al,
            "vacant_improved": vi,
            "instrument": (s.get("instrument") or "").strip(),
            "reason_code": (s.get("reason_code") or "").strip(),
            "dor_code_at_extract": (s.get("dor_code_at_extract") or "").strip(),
            "or_book": (s.get("or_book") or "").strip(),
            "or_page": (s.get("or_page") or "").strip(),
            "doc_num": (s.get("doc_num") or "").strip(),
            "price_per_sqft_at_sale": ppsf,
            "source_extract": s["source_extract"],
        }
        enriched_sales.append(rec)
        sales_by_folio[fo].append(rec)
        if is_al:
            q_sales_by_folio[fo].append(rec)

    sales_out_csv = os.path.join(PROP_DIR, "property-sales-enriched.csv")
    sales_fields = [
        "folio", "site_addr", "street_name", "land_use_group", "waterfront_class",
        "sale_date", "sale_year", "sale_amount", "cpi_adjusted_2026_usd",
        "qualified", "is_arms_length", "vacant_improved", "instrument", "reason_code",
        "dor_code_at_extract", "or_book", "or_page", "doc_num",
        "price_per_sqft_at_sale", "source_extract"
    ]
    with open(sales_out_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=sales_fields)
        w.writeheader()
        w.writerows(enriched_sales)

    enriched_parcels = []
    for r in vals_rows:
        fo = r["folio"]
        addr = r.get("site_addr", "").strip()
        sname = parse_street_name(addr)
        lug = r.get("land_use_group", "").strip()
        mv = to_float(r.get("market_value"))
        jv = to_float(r.get("just_value"))
        lv = to_float(r.get("land_value"))
        bv = to_float(r.get("building_value"))
        ev = to_float(r.get("extra_features_value"))
        av = to_float(r.get("assessed_value"))
        tv = to_float(r.get("taxable_value"))
        yb = to_int(r.get("year_built_act"))
        sqft = to_float(r.get("heated_area_sqft"), 0.0)
        beds = to_int(r.get("beds"))
        baths = to_float(r.get("baths"), None)
        if baths == 0.0:
            baths = None
        acreage = to_float(r.get("acreage"), None)
        lon = to_float(r.get("centroid_lon"), None)
        lat = to_float(r.get("centroid_lat"), None)

        dist_m = wf_dists.get(fo)
        wf_cls = "bayfront_or_canal" if (dist_m is not None and dist_m <= WATERFRONT_THRESHOLD_M) else "interior"
        land_share = round(lv / mv, 4) if mv > 0 else None
        val_psf = round(mv / sqft, 2) if (sqft >= 400 and mv > 0) else None
        teardown_sig = bool(lug == "SINGLE FAMILY" and land_share is not None and land_share >= 0.70 and yb is not None and yb < 1995)

        fl = flood_map.get(fo, {})
        dm = demo_map.get(fo)
        dp = dp_map.get(fo)
        qs = q_sales_by_folio.get(fo, [])
        first_q = qs[0] if qs else None
        last_q = qs[-1] if qs else None

        enriched_parcels.append({
            "folio": fo,
            "site_addr": addr,
            "street_name": sname,
            "dor_code": r.get("dor_code", ""),
            "land_use_group": lug,
            "waterfront_class": wf_cls,
            "shoreline_distance_m": dist_m,
            "market_value": round(mv, 2),
            "just_value": round(jv, 2),
            "land_value": round(lv, 2),
            "building_value": round(bv, 2),
            "extra_features_value": round(ev, 2),
            "assessed_value": round(av, 2),
            "taxable_value": round(tv, 2),
            "land_share_pct": round(land_share * 100, 2) if land_share is not None else None,
            "teardown_signal": teardown_sig,
            "year_built_act": yb,
            "era_cohort": era_cohort(yb),
            "heated_area_sqft": round(sqft, 1) if sqft > 0 else None,
            "value_per_sqft": val_psf,
            "beds": beds,
            "baths": baths,
            "acreage": acreage,
            "centroid_lon": lon,
            "centroid_lat": lat,
            "helene_modeled_depth_ft": fl.get("depth_ft"),
            "ground_ft_median": fl.get("ground_ft"),
            "post_helene_demolition_permit": bool(dm),
            "post_helene_demolition_date": dm["date"] if dm else None,
            "dp_davis_tier": dp["tier"] if dp else None,
            "total_sale_count": len(sales_by_folio.get(fo, [])),
            "qualified_sale_count": len(qs),
            "first_qualified_sale_date": first_q["sale_date"] if first_q else None,
            "first_qualified_sale_amount": first_q["sale_amount"] if first_q else None,
            "last_qualified_sale_date": last_q["sale_date"] if last_q else None,
            "last_qualified_sale_amount": last_q["sale_amount"] if last_q else None,
        })

    parcels_csv = os.path.join(PROP_DIR, "property-parcels-enriched.csv")
    parcels_json = os.path.join(PROP_DIR, "property-parcels-enriched.json")
    with open(parcels_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(enriched_parcels[0].keys()))
        w.writeheader()
        w.writerows(enriched_parcels)
    with open(parcels_json, "w", encoding="utf-8") as f:
        json.dump({
            "generated_on": "2026-12-17",
            "parcel_count": len(enriched_parcels),
            "waterfront_method": "Parcel polygon distance <= %.1fm to public/atlas.json island shoreline boundary (estimate)" % WATERFRONT_THRESHOLD_M,
            "privacy_note": "Living owner names, grantor/grantee names, and mailing addresses removed.",
            "parcels": enriched_parcels,
        }, f, indent=2)

    sf_parcels = [p for p in enriched_parcels if p["land_use_group"] == "SINGLE FAMILY"]
    sf_wf = [p for p in sf_parcels if p["waterfront_class"] == "bayfront_or_canal"]
    sf_int = [p for p in sf_parcels if p["waterfront_class"] == "interior"]

    lu_groups = defaultdict(list)
    for p in enriched_parcels:
        lu_groups[p["land_use_group"] or "OTHER"].append(p)
    land_use_breakdown = []
    for lug, items in sorted(lu_groups.items(), key=lambda x: -sum(i["market_value"] for i in x[1])):
        tot_mv = sum(i["market_value"] for i in items)
        tot_lv = sum(i["land_value"] for i in items)
        tot_bv = sum(i["building_value"] for i in items)
        land_use_breakdown.append({
            "land_use_group": lug,
            "parcel_count": len(items),
            "total_market_value": round(tot_mv, 2),
            "total_land_value": round(tot_lv, 2),
            "total_building_value": round(tot_bv, 2),
            "median_market_value": median_safe([i["market_value"] for i in items if i["market_value"] > 0]),
            "land_share_of_group_pct": round(tot_lv / tot_mv * 100, 2) if tot_mv > 0 else None,
        })

    by_yr = defaultdict(list)
    for s in enriched_sales:
        if s["is_arms_length"] and s["sale_year"]:
            by_yr[s["sale_year"]].append(s)

    annual_series = []
    for yr in sorted(by_yr):
        rows = by_yr[yr]
        sf_rows = [r for r in rows if r["land_use_group"] == "SINGLE FAMILY"]
        sf_ppsf = [r["price_per_sqft_at_sale"] for r in sf_rows if r["price_per_sqft_at_sale"] is not None]
        annual_series.append({
            "year": yr,
            "qualified_sales_all": len(rows),
            "qualified_sales_sf": len(sf_rows),
            "total_volume_nominal_usd": round(sum(r["sale_amount"] for r in rows), 2),
            "total_volume_cpi2026_usd": round(sum(r["cpi_adjusted_2026_usd"] for r in rows if r["cpi_adjusted_2026_usd"]), 2),
            "median_price_all_nominal_usd": median_safe([r["sale_amount"] for r in rows]),
            "median_price_all_cpi2026_usd": median_safe([r["cpi_adjusted_2026_usd"] for r in rows]),
            "median_price_sf_nominal_usd": median_safe([r["sale_amount"] for r in sf_rows]),
            "mean_price_sf_nominal_usd": mean_safe([r["sale_amount"] for r in sf_rows]),
            "median_price_sf_cpi2026_usd": median_safe([r["cpi_adjusted_2026_usd"] for r in sf_rows]),
            "median_sf_price_per_sqft_nominal": median_safe(sf_ppsf),
            "sf_ppsf_sample_size": len(sf_ppsf),
        })

    same_house_pairs = []
    teardown_rebuild_pairs = []
    p_by_fo = {p["folio"]: p for p in enriched_parcels}

    for fo, qs in q_sales_by_folio.items():
        p = p_by_fo.get(fo)
        if not p or p["land_use_group"] != "SINGLE FAMILY" or len(qs) < 2:
            continue
        yb = p["year_built_act"]
        for a, b in zip(qs, qs[1:]):
            d1 = datetime.strptime(a["sale_date"], "%Y-%m-%d")
            d2 = datetime.strptime(b["sale_date"], "%Y-%m-%d")
            yrs = (d2 - d1).days / 365.25
            if yrs < 1.0 or a["sale_amount"] < 5000 or b["sale_amount"] < 5000:
                continue
            nom_cagr = ((b["sale_amount"] / a["sale_amount"]) ** (1.0 / yrs) - 1.0) * 100.0
            real_cagr = None
            if a["cpi_adjusted_2026_usd"] and b["cpi_adjusted_2026_usd"]:
                real_cagr = ((b["cpi_adjusted_2026_usd"] / a["cpi_adjusted_2026_usd"]) ** (1.0 / yrs) - 1.0) * 100.0
            pair = {
                "folio": fo,
                "site_addr": p["site_addr"],
                "waterfront_class": p["waterfront_class"],
                "year_built_act": yb,
                "sale1_date": a["sale_date"],
                "sale1_amount": a["sale_amount"],
                "sale2_date": b["sale_date"],
                "sale2_amount": b["sale_amount"],
                "years_held": round(yrs, 2),
                "nominal_multiple": round(b["sale_amount"] / a["sale_amount"], 2),
                "nominal_cagr_pct": round(nom_cagr, 2),
                "real_cagr_pct": round(real_cagr, 2) if real_cagr is not None else None,
                "sale2_decade": (b["sale_year"] // 10) * 10,
            }
            if yb and yb <= a["sale_year"] and a["vacant_improved"] == "I" and b["vacant_improved"] == "I":
                same_house_pairs.append(pair)
            elif yb and a["sale_year"] < yb <= b["sale_year"]:
                teardown_rebuild_pairs.append(pair)

    by_dec_sh = defaultdict(list)
    for pr in same_house_pairs:
        by_dec_sh[pr["sale2_decade"]].append(pr)
    same_house_by_decade = []
    for dec in sorted(by_dec_sh):
        items = by_dec_sh[dec]
        same_house_by_decade.append({
            "exit_decade": "%ds" % dec,
            "pair_count": len(items),
            "median_years_held": median_safe([i["years_held"] for i in items]),
            "median_nominal_cagr_pct": median_safe([i["nominal_cagr_pct"] for i in items]),
            "median_real_cagr_pct": median_safe([i["real_cagr_pct"] for i in items]),
        })

    sh_wf = [pr for pr in same_house_pairs if pr["waterfront_class"] == "bayfront_or_canal"]
    sh_int = [pr for pr in same_house_pairs if pr["waterfront_class"] == "interior"]
    wf_comparison = {
        "threshold_meters": WATERFRONT_THRESHOLD_M,
        "waterfront_sf": {
            "parcel_count": len(sf_wf),
            "total_market_value": round(sum(p["market_value"] for p in sf_wf), 2),
            "median_market_value": median_safe([p["market_value"] for p in sf_wf]),
            "median_value_per_sqft": median_safe([p["value_per_sqft"] for p in sf_wf]),
            "median_land_share_pct": median_safe([p["land_share_pct"] for p in sf_wf]),
            "same_house_pairs": len(sh_wf),
            "median_same_house_nominal_cagr_pct": median_safe([pr["nominal_cagr_pct"] for pr in sh_wf]),
            "median_same_house_real_cagr_pct": median_safe([pr["real_cagr_pct"] for pr in sh_wf]),
        },
        "interior_sf": {
            "parcel_count": len(sf_int),
            "total_market_value": round(sum(p["market_value"] for p in sf_int), 2),
            "median_market_value": median_safe([p["market_value"] for p in sf_int]),
            "median_value_per_sqft": median_safe([p["value_per_sqft"] for p in sf_int]),
            "median_land_share_pct": median_safe([p["land_share_pct"] for p in sf_int]),
            "same_house_pairs": len(sh_int),
            "median_same_house_nominal_cagr_pct": median_safe([pr["nominal_cagr_pct"] for pr in sh_int]),
            "median_same_house_real_cagr_pct": median_safe([pr["real_cagr_pct"] for pr in sh_int]),
        },
    }
    wf_comparison["waterfront_median_value_multiple"] = round(
        wf_comparison["waterfront_sf"]["median_market_value"] / wf_comparison["interior_sf"]["median_market_value"], 2
    )
    wf_comparison["waterfront_ppsf_multiple"] = round(
        wf_comparison["waterfront_sf"]["median_value_per_sqft"] / wf_comparison["interior_sf"]["median_value_per_sqft"], 2
    )

    by_street = defaultdict(list)
    for p in sf_parcels:
        if p["street_name"]:
            by_street[p["street_name"]].append(p)
    street_leaderboard = []
    for sname, items in by_street.items():
        if len(items) < 5:
            continue
        top_sale = None
        for p in items:
            for s in q_sales_by_folio.get(p["folio"], []):
                if top_sale is None or s["sale_amount"] > top_sale["sale_amount"]:
                    top_sale = s
        wf_n = sum(1 for p in items if p["waterfront_class"] == "bayfront_or_canal")
        demo_n = sum(1 for p in items if p["post_helene_demolition_permit"])
        street_leaderboard.append({
            "street_name": sname,
            "sf_parcel_count": len(items),
            "waterfront_share_pct": round(wf_n / len(items) * 100, 1),
            "median_market_value": median_safe([p["market_value"] for p in items]),
            "median_value_per_sqft": median_safe([p["value_per_sqft"] for p in items]),
            "median_land_share_pct": median_safe([p["land_share_pct"] for p in items]),
            "median_year_built": int(round(statistics.median([p["year_built_act"] for p in items if p["year_built_act"]]))) if any(p["year_built_act"] for p in items) else None,
            "post_helene_demolitions": demo_n,
            "top_qualified_sale_amount": top_sale["sale_amount"] if top_sale else None,
            "top_qualified_sale_date": top_sale["sale_date"] if top_sale else None,
            "top_qualified_sale_addr": top_sale["site_addr"] if top_sale else None,
        })
    street_leaderboard.sort(key=lambda x: -(x["median_market_value"] or 0))

    era_order = [
        "1924-1929 Davis Era", "1930-1949 Pre-War & Post-War", "1950-1969 Mid-Century",
        "1970-1999 Late 20th Century", "2000-2019 Early 21st Century", "2020-2026 New Build",
        "Unimproved / Unknown"
    ]
    by_era = defaultdict(list)
    for p in sf_parcels:
        by_era[p["era_cohort"]].append(p)
    era_cohorts = []
    for ec in era_order:
        items = by_era.get(ec, [])
        if not items:
            continue
        td_n = sum(1 for p in items if p["teardown_signal"])
        dm_n = sum(1 for p in items if p["post_helene_demolition_permit"])
        era_cohorts.append({
            "era_cohort": ec,
            "sf_parcel_count": len(items),
            "median_market_value": median_safe([p["market_value"] for p in items]),
            "median_value_per_sqft": median_safe([p["value_per_sqft"] for p in items]),
            "median_land_share_pct": median_safe([p["land_share_pct"] for p in items]),
            "median_heated_sqft": median_safe([p["heated_area_sqft"] for p in items]),
            "teardown_signal_count": td_n,
            "teardown_signal_pct": round(td_n / len(items) * 100, 1),
            "post_helene_demolitions": dm_n,
            "post_helene_demolition_rate_pct": round(dm_n / len(items) * 100, 1),
        })

    def window_stats(start_dt, end_dt):
        rows = [s for s in enriched_sales if s["is_arms_length"] and start_dt <= s["sale_date"] <= end_dt]
        sf_rows = [s for s in rows if s["land_use_group"] == "SINGLE FAMILY"]
        vac_rows = [s for s in rows if s["vacant_improved"] == "V" or s["land_use_group"].startswith("VACANT")]
        fl_rows = [s for s in sf_rows if (p_by_fo.get(s["folio"], {}).get("helene_modeled_depth_ft") or 0) >= 0.5]
        dry_rows = [s for s in sf_rows if (p_by_fo.get(s["folio"], {}).get("helene_modeled_depth_ft") or 0) < 0.5]
        demo_rows = [s for s in rows if p_by_fo.get(s["folio"], {}).get("post_helene_demolition_permit")]
        months = max(1.0, (datetime.strptime(end_dt, "%Y-%m-%d") - datetime.strptime(start_dt, "%Y-%m-%d")).days / 30.4375)
        return {
            "window": "%s to %s" % (start_dt, end_dt),
            "months": round(months, 1),
            "qualified_sales_all": len(rows),
            "qualified_sales_per_month": round(len(rows) / months, 2),
            "qualified_sales_sf": len(sf_rows),
            "median_price_all_usd": median_safe([r["sale_amount"] for r in rows]),
            "median_price_sf_usd": median_safe([r["sale_amount"] for r in sf_rows]),
            "median_sf_ppsf": median_safe([r["price_per_sqft_at_sale"] for r in sf_rows]),
            "vacant_or_land_sales_count": len(vac_rows),
            "vacant_or_land_share_pct": round(len(vac_rows) / len(rows) * 100, 1) if rows else None,
            "flooded_zone_sf_sales": len(fl_rows),
            "flooded_zone_sf_median_usd": median_safe([r["sale_amount"] for r in fl_rows]),
            "dry_zone_sf_sales": len(dry_rows),
            "dry_zone_sf_median_usd": median_safe([r["sale_amount"] for r in dry_rows]),
            "post_helene_demo_parcel_sales": len(demo_rows),
            "post_helene_demo_parcel_median_usd": median_safe([r["sale_amount"] for r in demo_rows]),
        }

    post_helene_impact = {
        "pre_helene_24mo": window_stats("2022-10-01", "2024-09-26"),
        "post_helene_to_date": window_stats("2024-10-01", "2026-11-30"),
        "caveat": "HCPA deed recording lags ~2-4 weeks; post-Helene window covers 26 months through Nov 2026 recordings. Flood depth uses modeled East Bay peak (estimate); post-Helene demolition permits include baseline teardown activity (~60/185 expected at baseline).",
    }

    all_q = [s for s in enriched_sales if s["is_arms_length"]]
    top_sales = sorted(all_q, key=lambda x: -x["sale_amount"])[:15]
    top_sf_sales = sorted([s for s in all_q if s["land_use_group"] == "SINGLE FAMILY"], key=lambda x: -x["sale_amount"])[:15]

    ladders = []
    for fo, qs in q_sales_by_folio.items():
        p = p_by_fo.get(fo)
        if not p or p["land_use_group"] != "SINGLE FAMILY" or len(qs) < 5:
            continue
        span_yrs = qs[-1]["sale_year"] - qs[0]["sale_year"]
        if span_yrs < 35:
            continue
        ladders.append({
            "folio": fo,
            "site_addr": p["site_addr"],
            "year_built_act": p["year_built_act"],
            "waterfront_class": p["waterfront_class"],
            "qualified_sale_count": len(qs),
            "span_years": span_yrs,
            "first_sale": {"date": qs[0]["sale_date"], "amount": qs[0]["sale_amount"], "cpi2026": qs[0]["cpi_adjusted_2026_usd"]},
            "last_sale": {"date": qs[-1]["sale_date"], "amount": qs[-1]["sale_amount"], "cpi2026": qs[-1]["cpi_adjusted_2026_usd"]},
            "sales_ladder": [{"date": s["sale_date"], "amount": s["sale_amount"], "cpi2026": s["cpi_adjusted_2026_usd"], "vi": s["vacant_improved"]} for s in qs],
        })
    ladders.sort(key=lambda x: (-x["span_years"], -x["qualified_sale_count"]))

    tot_mv = sum(p["market_value"] for p in enriched_parcels)
    tot_lv = sum(p["land_value"] for p in enriched_parcels)
    tot_bv = sum(p["building_value"] for p in enriched_parcels)
    tot_av = sum(p["assessed_value"] for p in enriched_parcels)
    tot_tv = sum(p["taxable_value"] for p in enriched_parcels)
    sf_mv = sum(p["market_value"] for p in sf_parcels)
    sf_lv = sum(p["land_value"] for p in sf_parcels)
    sf_bv = sum(p["building_value"] for p in sf_parcels)

    insights = {
        "generated_on": "2026-12-17",
        "data_coverage": {
            "tax_roll_snapshot": "2026-12-16 (HCPA HC_Parcels FeatureServer, 2026 tax roll)",
            "sales_date_range": "%s to %s" % (enriched_sales[0]["sale_date"], enriched_sales[-1]["sale_date"]),
            "total_sales_records": len(enriched_sales),
            "new_q4_2026_sales_added": added_q4,
            "qualified_arms_length_sales": len(all_q),
            "cpi_base": "BLS CPI-U (CPIAUCNS) 2026 YTD average (Jan-Nov 2026)",
        },
        "historical_anchor_1924": {
            "event": "Oct 4, 1924 D.P. Davis Islands opening-day sale",
            "nominal_usd": 1683582,
            "cpi_2026_usd": round(1683582 * cpi[1924]["mult"], 2),
            "cpi_multiplier_1924_to_2026": round(cpi[1924]["mult"], 4),
            "note": "Reported 306 lots sold on opening day (Batch 2 auction catalog).",
        },
        "island_summary_kpis": {
            "total_parcels": len(enriched_parcels),
            "total_market_value_usd": round(tot_mv, 2),
            "total_land_value_usd": round(tot_lv, 2),
            "total_building_value_usd": round(tot_bv, 2),
            "total_land_share_pct": round(tot_lv / tot_mv * 100, 2),
            "total_assessed_value_usd": round(tot_av, 2),
            "total_taxable_value_usd": round(tot_tv, 2),
            "single_family_parcels": len(sf_parcels),
            "single_family_market_value_usd": round(sf_mv, 2),
            "single_family_land_value_usd": round(sf_lv, 2),
            "single_family_building_value_usd": round(sf_bv, 2),
            "single_family_land_share_pct": round(sf_lv / sf_mv * 100, 2),
            "single_family_median_market_value_usd": median_safe([p["market_value"] for p in sf_parcels]),
            "single_family_median_value_per_sqft": median_safe([p["value_per_sqft"] for p in sf_parcels]),
            "single_family_over_1m_count": sum(1 for p in sf_parcels if p["market_value"] >= 1_000_000),
            "single_family_over_5m_count": sum(1 for p in sf_parcels if p["market_value"] >= 5_000_000),
            "teardown_signal_parcels_count": sum(1 for p in sf_parcels if p["teardown_signal"]),
        },
        "land_use_breakdown": land_use_breakdown,
        "waterfront_vs_interior": wf_comparison,
        "annual_time_series": annual_series,
        "repeat_sale_appreciation": {
            "same_house_pair_count": len(same_house_pairs),
            "same_house_median_years_held": median_safe([pr["years_held"] for pr in same_house_pairs]),
            "same_house_median_nominal_cagr_pct": median_safe([pr["nominal_cagr_pct"] for pr in same_house_pairs]),
            "same_house_median_real_cagr_pct": median_safe([pr["real_cagr_pct"] for pr in same_house_pairs]),
            "same_house_by_exit_decade": same_house_by_decade,
            "teardown_rebuild_pair_count": len(teardown_rebuild_pairs),
            "teardown_rebuild_median_years_held": median_safe([pr["years_held"] for pr in teardown_rebuild_pairs]),
            "teardown_rebuild_median_nominal_multiple": median_safe([pr["nominal_multiple"] for pr in teardown_rebuild_pairs]),
            "teardown_rebuild_median_nominal_cagr_pct": median_safe([pr["nominal_cagr_pct"] for pr in teardown_rebuild_pairs]),
            "teardown_rebuild_median_real_cagr_pct": median_safe([pr["real_cagr_pct"] for pr in teardown_rebuild_pairs]),
        },
        "street_leaderboard": street_leaderboard,
        "era_cohorts_and_teardowns": era_cohorts,
        "post_helene_market_impact": post_helene_impact,
        "top_qualified_sales_all": top_sales,
        "top_qualified_sales_sf": top_sf_sales,
        "longest_tracked_price_ladders": ladders[:15],
    }

    insights_path = os.path.join(PROP_DIR, "property-market-insights.json")
    with open(insights_path, "w", encoding="utf-8") as f:
        json.dump(insights, f, indent=2)

    print("=== BATCH 96XX PROPERTY ANALYSIS COMPLETE ===")
    print("Sales: %d total (+%d Q4 2026), %d qualified arm's-length, range %s..%s" % (len(enriched_sales), added_q4, len(all_q), enriched_sales[0]["sale_date"], enriched_sales[-1]["sale_date"]))
    print("Island Total: $%s (Land $%s = %.1f%%, Bldg $%s)" % (format(tot_mv, ",.0f"), format(tot_lv, ",.0f"), tot_lv / tot_mv * 100, format(tot_bv, ",.0f")))
    print("SF Total (%d): $%s, median $%s, med $/sqft $%.0f" % (len(sf_parcels), format(sf_mv, ",.0f"), format(insights["island_summary_kpis"]["single_family_median_market_value_usd"], ",.0f"), insights["island_summary_kpis"]["single_family_median_value_per_sqft"]))
    print("Waterfront (%d) vs Interior (%d): med $%s ($%.0f/sf) vs $%s ($%.0f/sf) -> %.2fx" % (
        len(sf_wf), len(sf_int),
        format(wf_comparison["waterfront_sf"]["median_market_value"], ",.0f"), wf_comparison["waterfront_sf"]["median_value_per_sqft"],
        format(wf_comparison["interior_sf"]["median_market_value"], ",.0f"), wf_comparison["interior_sf"]["median_value_per_sqft"],
        wf_comparison["waterfront_median_value_multiple"]
    ))
    print("Teardown signal (SF land>=70%%, yr<1995): %d parcels" % insights["island_summary_kpis"]["teardown_signal_parcels_count"])
    print("Same-house repeat sales: %d pairs, med nominal CAGR %.2f%%, real CAGR %.2f%%" % (
        len(same_house_pairs), insights["repeat_sale_appreciation"]["same_house_median_nominal_cagr_pct"], insights["repeat_sale_appreciation"]["same_house_median_real_cagr_pct"]
    ))
    print("Teardown/rebuild pairs: %d pairs, med multiple %.2fx, med nom CAGR %.2f%%" % (
        len(teardown_rebuild_pairs), insights["repeat_sale_appreciation"]["teardown_rebuild_median_nominal_multiple"], insights["repeat_sale_appreciation"]["teardown_rebuild_median_nominal_cagr_pct"]
    ))
    print("Era cohorts:")
    for ec in era_cohorts:
        print("  %-28s n=%4d med=$%10s $%4.0f/sf land=%4.1f%% td=%3d demo=%2d (%.1f%%)" % (
            ec["era_cohort"], ec["sf_parcel_count"],
            format(ec["median_market_value"] or 0, ",.0f"), ec["median_value_per_sqft"] or 0,
            ec["median_land_share_pct"] or 0, ec["teardown_signal_count"], ec["post_helene_demolitions"], ec["post_helene_demolition_rate_pct"]
        ))
    print("Top 10 streets by median SF value:")
    for st in street_leaderboard[:10]:
        print("  %-20s n=%3d wf=%5.1f%% med=$%10s $%4.0f/sf land=%4.1f%% demos=%d" % (
            st["street_name"], st["sf_parcel_count"], st["waterfront_share_pct"],
            format(st["median_market_value"] or 0, ",.0f"), st["median_value_per_sqft"] or 0,
            st["median_land_share_pct"] or 0, st["post_helene_demolitions"]
        ))
    print("Post-Helene comparison:")
    print("  Pre  (Oct 22 - Sep 24):", post_helene_impact["pre_helene_24mo"])
    print("  Post (Oct 24 - Nov 26):", post_helene_impact["post_helene_to_date"])
    print("Top 5 SF qualified sales:")
    for s in top_sf_sales[:5]:
        print("  %s %-22s $%12s (2026$: $%12s)" % (s["sale_date"], s["site_addr"], format(s["sale_amount"], ",.0f"), format(s["cpi_adjusted_2026_usd"] or 0, ",.0f")))
    print("Top 5 longest price ladders:")
    for l in ladders[:5]:
        print("  %-22s (%s) %d sales, %d yrs: $%s (%s) -> $%s (%s)" % (
            l["site_addr"], l["year_built_act"], l["qualified_sale_count"], l["span_years"],
            format(l["first_sale"]["amount"], ",.0f"), l["first_sale"]["date"][:4],
            format(l["last_sale"]["amount"], ",.0f"), l["last_sale"]["date"][:4]
        ))


if __name__ == "__main__":
    main()
