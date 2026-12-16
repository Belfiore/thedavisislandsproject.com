#!/usr/bin/env python3
"""Build the auction topic package's ingestion files from research/auction/catalog.

Writes, next to this package's catalog:
  research/auction/records.json   claim rows in RESEARCH.md delivery v1 row format
  research/auction/manifest.json  delivery manifest (accepted by scripts/stage.py)
  research/auction/timeline.csv   timeline rows for the page (events, dated)
Standard library only. Deterministic: rerunning on an unchanged catalog gives
byte-identical files. Usage: python3 research/tools/build_auction_package.py [--check]
--check exits 1 if the committed files differ from a fresh build.
"""
import csv, hashlib, io, json, sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
PKG = REPO / "research" / "auction"
CAT, MAIN = PKG / "catalog", REPO / "research" / "catalog"
# Order used for the timeline's firmest_evidence_class column: how firmly the event
# itself is attested. Derived values (interpretations, estimates) rank below
# plain secondary statements because they rest on them.
RANK = ["verified_primary_fact", "corroborated_fact", "community_recollection",
        "unverified_assertion", "interpretation", "estimate", "speculation", "unknown"]
# Main-catalog events that belong on the sales timeline (not copied, only referenced).
MAIN_EVENTS = ["evt-0015", "evt-0016", "evt-0018", "evt-0022"]


def load(d, name):
    f = d / f"{name}.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else []


def full(d):
    if not d:
        return None
    p = d.split("-")
    return "-".join((p + ["01", "01"])[:3])


def build():
    sources = {s["id"]: s for d in (MAIN, CAT) for s in load(d, "sources")}
    claims = {c["id"]: c for d in (MAIN, CAT) for c in load(d, "claims")}
    pkg_claims = load(CAT, "claims")
    recs = []
    for c in pkg_claims:
        s = sources[c["source_refs"][0]]
        r = {"id": c["id"], "subject": c["subject"], "field": c["predicate"], "value": c["value"],
             "citation": f"{s['title']}: {c['citation']}", "confidence": c["confidence"],
             "precision": c["precision"], "start": full(c.get("start")), "end": full(c.get("end")),
             "evidence_class": c["evidence_class"], "other_sources": c["source_refs"][1:],
             "notes": c.get("notes"), "conflicting_references": c.get("conflict_refs", []),
             "parcel_refs": c.get("parcel_refs", [])}
        if r["precision"] == "unknown":
            r["start"] = r["end"] = None
        recs.append(r)
    data = (json.dumps(recs, indent=1, ensure_ascii=False) + "\n").encode()

    originals = []
    for a in load(CAT, "assets"):
        lc = a.get("local_copy")
        if lc and lc.get("in_repo"):
            originals.append({"locator": a.get("url") or a.get("identifier"), "sha256": lc["sha256"],
                              "path": lc["path"], "asset": a["id"], "rights": a.get("rights_status")})
    manifest = {"version": 1,
                "source": {"id": "dip-research-auction", "kind": "dataset",
                           "title": "The Davis Islands Project research package: D. P. Davis lot sales 1924-1925 and the 1954 city auction",
                           "locator": "https://github.com/Belfiore/thedavisislandsproject.com/tree/main/research/auction",
                           "rights": "Research compilation by The Davis Islands Project. Each row cites its own sources, which keep their own rights (research/auction/catalog/sources.json). Committed images are public domain per the Tampa-Hillsborough County Public Library.",
                           "retrieved_on": "2026-12-16"},
                "data": "records.json", "sha256": hashlib.sha256(data).hexdigest(),
                "originals": originals,
                "processing": "Built from research/auction/catalog/claims.json by research/tools/build_auction_package.py. Partial dates expanded to the first day of the period; end bounds exclusive. Text ids are provisional subject keys (ADR-0001)."}
    mtext = json.dumps(manifest, indent=1, ensure_ascii=False) + "\n"

    events = [e for e in load(MAIN, "events") if e["id"] in MAIN_EVENTS] + load(CAT, "events")
    events.sort(key=lambda e: (e.get("start") or "9999", e["id"]))
    buf = io.StringIO(newline="")
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(["event_id", "start", "end_exclusive", "precision", "title", "sale_kind",
                "firmest_evidence_class", "claim_refs", "source_refs", "conflict_refs",
                "in_geographic_scope", "catalog"])
    for e in events:
        cl = [claims[i] for i in e.get("claim_refs", []) if i in claims]
        best = min((RANK.index(c["evidence_class"]) for c in cl), default=RANK.index("unknown"))
        cfl = sorted({x for c in cl for x in c.get("conflict_refs", [])})
        w.writerow([e["id"], e.get("start") or "", e.get("end") or "", e.get("precision", ""),
                    e.get("title", ""), e.get("sale_kind", ""), RANK[best],
                    " ".join(e.get("claim_refs", [])), " ".join(e.get("source_refs", [])),
                    " ".join(cfl), e.get("in_geographic_scope", True),
                    "main" if e["id"] in MAIN_EVENTS else "auction"])
    return {"records.json": data, "manifest.json": mtext.encode(), "timeline.csv": buf.getvalue().encode()}


if __name__ == "__main__":
    out = build()
    if "--check" in sys.argv:
        stale = [n for n, b in out.items() if not (PKG / n).exists() or (PKG / n).read_bytes() != b]
        print("stale: " + ", ".join(stale) if stale else "auction package files are current")
        sys.exit(1 if stale else 0)
    for n, b in out.items():
        (PKG / n).write_bytes(b)
    print(f"wrote {', '.join(out)} ({json.loads(out['records.json']).__len__()} records)")
