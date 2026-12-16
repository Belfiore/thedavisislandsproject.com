#!/usr/bin/env python3
"""Export research claims to the repository's RESEARCH.md delivery format.

Writes one delivery folder per citing source (the first entry in a claim's
source_refs) under .local/incoming/research-<src-id>/ (ignored by Git), then
optionally stages each with scripts/stage.py. Text ids (plc-0001 and so on)
are used as provisional cross-source subject keys; see
research/decisions/ADR-0001. Partial dates are expanded to the first day of the
period; end bounds stay exclusive.
Usage: python3 research/tools/export_deliveries.py [--stage]
"""
import hashlib, json, subprocess, sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
CAT = REPO / "research" / "catalog"
OUT = REPO / ".local" / "incoming"

def full(d):
    if not d:
        return None
    p = d.split("-")
    return "-".join((p + ["01", "01"])[:3])

DIRS = [CAT] + sorted(p for p in (REPO / "research").glob("*/catalog") if p.is_dir())  # topic packages, ADR-0010
sources, claims = {}, []
for d in DIRS:
    if (d / "sources.json").exists():
        sources.update({s["id"]: s for s in json.loads((d / "sources.json").read_text())})
    if (d / "claims.json").exists():
        claims += json.loads((d / "claims.json").read_text())
groups = {}
for c in claims:
    groups.setdefault(c["source_refs"][0], []).append(c)

made = []
for sid, rows in sorted(groups.items()):
    s = sources[sid]
    recs = []
    for c in rows:
        r = {"id": c["id"], "subject": c["subject"], "field": c["predicate"], "value": c["value"],
             "citation": f"{s['title']}: {c['citation']}", "confidence": c["confidence"],
             "precision": c["precision"], "start": full(c.get("start")), "end": full(c.get("end")),
             "evidence_class": c["evidence_class"], "other_sources": c["source_refs"][1:],
             "notes": c.get("notes"), "conflicting_references": c.get("conflict_refs", [])}
        if r["precision"] == "unknown":
            r["start"] = r["end"] = None
        recs.append(r)
    folder = OUT / f"research-{sid}"
    folder.mkdir(parents=True, exist_ok=True)
    data = (json.dumps(recs, indent=1, ensure_ascii=False) + "\n").encode()
    (folder / "records.json").write_bytes(data)
    manifest = {"version": 1, "source": {"id": sid, "kind": s["kind"], "title": s["title"],
                "locator": s.get("url") or s.get("identifier") or s.get("repository", "unknown"),
                "rights": s["rights"], "retrieved_on": s.get("retrieved_on") or "2026-12-15"},
                "data": "records.json", "sha256": hashlib.sha256(data).hexdigest(), "originals": [],
                "processing": "Exported from research/catalog/claims.json by research/tools/export_deliveries.py."}
    (folder / "manifest.json").write_text(json.dumps(manifest, indent=1) + "\n")
    made.append(folder / "manifest.json")

print(f"{len(made)} deliveries, {len(claims)} claims")
if "--stage" in sys.argv:
    bad = 0
    for m in made:
        r = subprocess.run([sys.executable, str(REPO / "scripts" / "stage.py"), str(m)], cwd=REPO, capture_output=True, text=True)
        if r.returncode:
            bad += 1
            print("FAIL", m.parent.name, (r.stderr or r.stdout).strip()[-300:])
    print(f"staged {len(made) - bad} of {len(made)}")
    sys.exit(1 if bad else 0)
