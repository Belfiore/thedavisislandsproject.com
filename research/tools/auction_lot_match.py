#!/usr/bin/env python3
"""Match 1924-1926 Davis Islands lot and block references to modern parcels.

Reads research/auction/lots-referenced.csv (block, lot, par_id), queries the
Hillsborough County parcels layer (HC_Parcels FeatureServer 0) for parcels whose
LEGAL1 starts with 'DAVIS IS', parses 'Lot(s) ... Block N' phrases in LEGAL2-4,
and writes research/auction/lot-parcel-matches.csv. Owner fields are never
requested. A match means the modern legal description names that original plat
lot and block; it is an interpretation, not proof that boundaries are unchanged
(replats and part-lot splits are flagged). Standard library only.
Usage: python3 research/tools/auction_lot_match.py
"""
import csv, json, re, urllib.parse, urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
URL = "https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0/query"
FIELDS = "FOLIO,LEGAL1,LEGAL2,LEGAL3,LEGAL4,SITE_ADDR,ACT"

def fetch():
    rows, off = [], 0
    while True:
        q = urllib.parse.urlencode({"where": "LEGAL1 LIKE 'DAVIS IS%'", "outFields": FIELDS,
             "returnGeometry": "false", "resultOffset": off, "resultRecordCount": 1000, "f": "json"})
        with urllib.request.urlopen(URL + "?" + q, timeout=60) as r:
            d = json.load(r)
        feats = [f["attributes"] for f in d.get("features", [])]
        rows += feats
        if not d.get("exceededTransferLimit") or not feats:
            return rows
        off += len(feats)

NUM = re.compile(r"(\d+)\s*(?:thru|to|-)\s*(\d+)|(\d+)", re.I)
SEG = re.compile(r"lots?\s+((?:\d+|thru|to|incl|and|&|,|\s|-)+?)\s*(?:block|blk)\.?\s*(\d+)", re.I)

def parse(text):
    """Return {(block, lot)} named in a legal description.

    Each 'Block N' closes a segment that starts at the first 'Lot' after the
    previous block. Segments with metes-and-bounds words fall back to a strict
    'Lots <numbers> Block N' pattern so bearings and distances are not read as lots.
    """
    out = set()
    text = re.sub(r"\b(thru|to)\s+lots?\s+", r"\1 ", text or "", flags=re.I)
    prev = 0
    for m in re.finditer(r"\b(?:block|blk)\.?\s*(\d+)", text, re.I):
        seg, blk = text[prev:m.start()], int(m.group(1))
        prev = m.end()
        i = re.search(r"\blots?\b", seg, re.I)
        if not i:
            continue
        seg = seg[i.start():]
        if re.search(r"\b(deg|min|sec|cor|thn|run|beg|pob)\b", seg, re.I):
            strict = SEG.search(seg + " Block " + str(blk))
            seg = strict.group(0) if strict else ""
        seg = re.sub(r"\d+(\.\d+)?\s*ft\b|\d+/\d+", " ", seg, flags=re.I)
        for a, b, c in NUM.findall(seg):
            if c:
                out.add((blk, int(c)))
            elif a and b and int(b) >= int(a) and int(b) - int(a) < 60:
                out.update((blk, n) for n in range(int(a), int(b) + 1))
    return out

def main():
    wanted = list(csv.DictReader(open(ROOT / "auction" / "lots-referenced.csv")))
    parcels = fetch()
    index = {}
    for p in parcels:
        text = " ".join(x for x in (p.get("LEGAL2"), p.get("LEGAL3"), p.get("LEGAL4")) if x)
        partial = bool(re.search(r"part|less|1/2|\bft\b|desc|replat|\bnow\b|subdivision", text + " " + (p.get("LEGAL1") or ""), re.I))
        for key in parse(text):
            index.setdefault(key, []).append((p, text, partial))
    with open(ROOT / "auction" / "lot-parcel-matches.csv", "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["par_id", "block", "lot", "folio", "site_addr", "year_built_act", "legal_excerpt", "match", "retrieved_on"])
        for r in wanted:
            hits = index.get((int(r["block"]), int(r["lot"])), [])
            if not hits:
                w.writerow([r["par_id"], r["block"], r["lot"], "", "", "", "", "none", date.today().isoformat()])
            for p, text, partial in hits:
                w.writerow([r["par_id"], r["block"], r["lot"], p["FOLIO"], p.get("SITE_ADDR") or "", p.get("ACT") or "",
                            text[:160], "named_with_part_lot_or_replat_terms" if partial else "named_whole_lots_only", date.today().isoformat()])
    print(len(parcels), "parcels scanned;", len(wanted), "lots looked up")

if __name__ == "__main__":
    main()
