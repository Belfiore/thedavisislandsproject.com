#!/usr/bin/env python3
"""Incremental, privacy-safe HCPA sales refresh for Davis Islands (Batch 96xx).

Workflow:
1. Queries Hillsborough County ArcGIS HC_Parcels FeatureServer/0 for Davis Islands
   parcels with S_DATE newer than the latest sale_date in our local sales dataset.
2. Fetches detailed salesHistory from HCPA CommonServices ParcelData for only those
   changed parcels (respectful concurrency, 3 retries, explicit User-Agent).
3. Immediately strips living owner, grantor/grantee, and mailingAddress fields.
4. Writes newly recorded deeds to a JSON delta file for merge by analyze_property_market.py.
"""
import argparse
import csv
import json
import os
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

HC_PARCELS_QUERY = "https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0/query"
HCPA_PARCELDATA = "https://gis.hcpafl.org/CommonServices/property/search/ParcelData"
DAVIS_ISLANDS_BBOX = "-82.470,27.905,-82.440,27.942"
USER_AGENT = "Mozilla/5.0 (compatible; DavisIslandsProjectResearch/1.0; +https://davisislandsproject.com)"


def fetch_json(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def find_updated_parcels(known_folios, since_date):
    params = urllib.parse.urlencode({
        "where": "S_DATE > timestamp '%s 00:00:00'" % since_date,
        "geometry": DAVIS_ISLANDS_BBOX,
        "geometryType": "esriGeometryEnvelope",
        "inSR": "4326",
        "spatialRel": "esriSpatialRelIntersects",
        "outFields": "FOLIO,PIN,STRAP,SITE_ADDR,DOR_CODE,S_DATE,S_AMT",
        "returnGeometry": "false",
        "f": "json",
    })
    data = fetch_json(HC_PARCELS_QUERY + "?" + params)
    out = []
    for feat in data.get("features", []):
        attrs = feat.get("attributes") or {}
        fo = str(attrs.get("FOLIO") or "").strip()
        if fo in known_folios:
            out.append({
                "folio": fo,
                "pin": str(attrs.get("STRAP") or attrs.get("PIN") or "").strip(),
                "site_addr": str(attrs.get("SITE_ADDR") or "").strip(),
                "dor_code": str(attrs.get("DOR_CODE") or "").strip(),
            })
    return out


def fetch_parcel_sales(item, since_date):
    pin = item["pin"]
    if not pin:
        return []
    url = HCPA_PARCELDATA + "?" + urllib.parse.urlencode({"pin": pin})
    data = None
    for attempt in range(3):
        try:
            data = fetch_json(url, timeout=30)
            break
        except Exception:
            time.sleep(2 * (attempt + 1))
    if not data:
        return []

    sales = []
    for s in data.get("salesHistory") or []:
        sd = str(s.get("saleDate") or "")[:10]
        if sd > since_date:
            qual_raw = str(s.get("qualified") or "").upper()
            vi_raw = str(s.get("vacOrImp") or "").upper()
            sales.append({
                "folio": item["folio"],
                "site_addr": item["site_addr"],
                "sale_date": sd,
                "sale_amount": float(s.get("salePrice") or 0),
                "qualified": "Q" if qual_raw.startswith("Q") else "U",
                "reason_code": "",
                "vacant_improved": "I" if vi_raw.startswith("I") else ("V" if vi_raw.startswith("V") else ""),
                "instrument": str(s.get("deedType") or "").strip(),
                "dor_code_at_extract": item["dor_code"],
                "or_book": str(s.get("book") or "").strip(),
                "or_page": str(s.get("page") or "").strip(),
                "doc_num": str(s.get("docnum") or "").strip(),
            })
    return sales


def main():
    ap = argparse.ArgumentParser(description="Fetch incremental HCPA sales for Davis Islands")
    ap.add_argument("--parcels-csv", default="research/datasets/property/hcpa-values-davis-islands-2026-12-16.csv")
    ap.add_argument("--since", required=True, help="ISO date YYYY-MM-DD (fetch sales strictly after this date)")
    ap.add_argument("--out", required=True, help="Output JSON file path for new sales")
    ap.add_argument("--workers", type=int, default=4, help="Max concurrent HCPA requests (keep <= 6)")
    args = ap.parse_args()

    known_folios = set()
    with open(args.parcels_csv, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            known_folios.add(r["folio"].strip())

    updated = find_updated_parcels(known_folios, args.since)
    print("Found %d Davis Islands parcels with S_DATE > %s" % (len(updated), args.since))

    new_sales = []
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        for rows in ex.map(lambda it: fetch_parcel_sales(it, args.since), updated):
            new_sales.extend(rows)

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(new_sales, f, indent=2)
    print("Wrote %d newly recorded sales to %s" % (len(new_sales), args.out))


if __name__ == "__main__":
    main()
