"""Validate a v1 research delivery and append it to an offline review queue."""
import argparse
import csv
import hashlib
import io
import json
import math
import re
import sqlite3
from datetime import date
from pathlib import Path

QUEUE = Path(__file__).resolve().parents[1] / ".local" / "review.sqlite3"
PRECISIONS = {"day", "month", "year", "decade", "range", "approximate", "unknown"}
CONFIDENCE = {"verified", "supported", "approximate", "inferred", "recollection",
              "unverified", "unknown"}
SCHEMA = """
create table if not exists delivery (digest text primary key, manifest text not null);
create table if not exists candidate (
  digest text primary key, source text, record_id text, subject text, field text,
  begins text, ends text, value text, payload text,
  state text default 'pending' check (state in ('pending','held','rejected','reviewed'))
);
create table if not exists member (
  delivery text references delivery, candidate text references candidate,
  primary key (delivery, candidate)
);
create index if not exists by_record on candidate (source, record_id);
create index if not exists by_subject on candidate (subject, field);
create view if not exists possible_conflict as
  select a.digest as left_id, b.digest as right_id
  from candidate a join candidate b on a.digest < b.digest
  where (a.source = b.source and a.record_id = b.record_id and a.payload <> b.payload)
     or (a.subject = b.subject and a.field = b.field and a.value <> b.value
         and (a.begins is null or b.ends is null or a.begins < b.ends)
         and (b.begins is null or a.ends is null or b.begins < a.ends));
"""


def require(ok, message):
    if not ok:
        raise ValueError(message)


def canonical(value):
    return json.dumps(value, allow_nan=False, sort_keys=True, separators=(",", ":"))


def digest(value):
    return hashlib.sha256(canonical(value).encode()).hexdigest()


def required(row, fields):
    require(isinstance(row, dict), "Expected an object")
    for field in fields.split():
        require(isinstance(row.get(field), str) and row[field].strip(), f"Missing {field}")


def check_date(value):
    require(isinstance(value, str) and date.fromisoformat(value).isoformat() == value,
            "Expected ISO calendar date")


def validate_geometry(geom):
    depths = {"Point": 0, "LineString": 1, "Polygon": 2, "MultiPolygon": 3}
    require(isinstance(geom, dict) and geom.get("type") in depths, "Unsupported geometry")
    polygon = geom["type"] in ("Polygon", "MultiPolygon")

    def walk(coords, depth):
        require(isinstance(coords, list) and coords, "Missing coordinates")
        if depth == 0:
            require(len(coords) == 2 and all(type(n) in (int, float) and math.isfinite(n)
                                            for n in coords)
                    and abs(coords[0]) <= 180 and abs(coords[1]) <= 90, "Invalid WGS84 pair")
            return
        if depth == 1:
            require(len(coords) >= 2, "Short line")
            if polygon:
                require(len(coords) >= 4 and coords[0] == coords[-1], "Unclosed ring")
        for child in coords:
            walk(child, depth - 1)
    walk(geom.get("coordinates"), depths[geom["type"]])


def validate(row):
    required(row, "id subject field citation precision confidence")
    require(row["confidence"] in CONFIDENCE and row["precision"] in PRECISIONS,
            "Invalid confidence or date precision")
    for key in ("start", "end"):
        if row.get(key) in ("", None):
            row[key] = None
        else:
            check_date(row[key])
    start, end = row["start"], row["end"]
    require((row["precision"] == "unknown") == (start is None and end is None),
            "Unknown periods must be undated. Other periods need at least one bound")
    require(not start or not end or start < end, "Period is empty or reversed")
    if "geometry" in row:
        validate_geometry(row["geometry"])
    else:
        required(row, "value")
    return row


def rows(path, manifest):
    filename = manifest["data"]
    require(Path(filename).name == filename, "Data must be a sibling file")
    file = path.parent / filename
    require(not file.is_symlink(), "No data symlinks")
    data = file.read_bytes()
    require(hashlib.sha256(data).hexdigest() == manifest["sha256"], "Data checksum mismatch")
    text = data.decode("utf-8-sig")
    if file.suffix == ".csv":
        reader = csv.DictReader(io.StringIO(text, newline=""), strict=True)
        keys = reader.fieldnames or []
        require(len(set(keys)) == len(keys), "Duplicate column")
        for item in reader:
            require(None not in item and None not in item.values(), "Malformed CSV")
            yield item
    elif file.suffix == ".geojson":
        geo = json.loads(text)
        require(isinstance(geo, dict) and geo.get("type") == "FeatureCollection"
                and "crs" not in geo and isinstance(geo.get("features"), list),
                "Expected a WGS84 FeatureCollection")
        for feature in geo["features"]:
            require(isinstance(feature, dict) and feature.get("type") == "Feature"
                    and isinstance(feature.get("properties"), dict), "Invalid feature")
            yield {**feature["properties"], "geometry": feature.get("geometry")}
    else:
        records = json.loads(text)
        require(file.suffix == ".json" and isinstance(records, list), "Expected a JSON array")
        yield from records


def stage(path, queue=QUEUE):
    manifest = json.loads(path.read_text(encoding="utf-8"))
    required(manifest, "data sha256")
    require(manifest.get("version") == 1, "Expected delivery version 1")
    source = manifest.get("source")
    required(source, "id title kind locator rights retrieved_on")
    check_date(source["retrieved_on"])
    for asset in manifest.get("originals", []):
        required(asset, "locator sha256")
        require(re.fullmatch("[0-9a-f]{64}", asset["sha256"]), "Invalid original checksum")
    batch = digest(manifest)
    queue.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    db = sqlite3.connect(queue)
    total = added = 0
    try:
        db.execute("pragma foreign_keys = on")
        db.executescript(SCHEMA)
        with db:
            db.execute("insert or ignore into delivery values (?,?)", (batch, canonical(manifest)))
            for total, row in enumerate(rows(path, manifest), 1):
                try:
                    validate(row)
                except ValueError as e:
                    raise ValueError(f"Record {total}: {e}") from e
                key = digest([source, row])
                values = (key, source["id"], row["id"], row["subject"], row["field"],
                          row["start"], row["end"], canonical([row.get("value"), row.get("geometry")]),
                          canonical(row))
                added += db.execute("""insert or ignore into candidate
                    (digest,source,record_id,subject,field,begins,ends,value,payload)
                    values (?,?,?,?,?,?,?,?,?)""", values).rowcount
                db.execute("insert or ignore into member values (?,?)", (batch, key))
            require(total, "Empty delivery")
            conflicts = db.execute("""select count(*) from possible_conflict
                where left_id in (select candidate from member where delivery = ?)
                   or right_id in (select candidate from member where delivery = ?)""",
                                   (batch, batch)).fetchone()[0]
        return {"delivery": batch, "new": added, "duplicates": total - added,
                "possible_conflicts": conflicts}
    finally:
        db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    args = parser.parse_args()
    try:
        print(canonical(stage(args.manifest)))
    except (ValueError, TypeError, OSError, sqlite3.Error, csv.Error, OverflowError) as error:
        parser.error(str(error))
