"""Synthetic research batches. None of these data represent actual places."""
import csv
import hashlib
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

from scripts.stage import stage


class StagingTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.queue = self.root / "review.sqlite3"
        self.record = dict(id="r1", subject="test-1", field="name", value="Example",
                           citation="Test p. 1", confidence="inferred", precision="range",
                           start="1900-01-01", end="1910-01-01")

    def batch(self, *records, suffix="json"):
        data = self.root / f"records.{suffix}"
        if suffix == "csv":
            with data.open("w", newline="") as output:
                writer = csv.DictWriter(output, fieldnames=records[0].keys())
                writer.writeheader()
                writer.writerows(records)
        elif suffix == "geojson":
            data.write_text(json.dumps(dict(type="FeatureCollection", features=records)))
        else:
            data.write_text(json.dumps(records))
        manifest = self.root / "batch.json"
        source = dict(id="s1", title="Test set", kind="fixture", rights="Tests only",
                      locator="TEST", retrieved_on="2000-01-01")
        manifest.write_text(json.dumps(dict(version=1, source=source, data=data.name,
                                            sha256=hashlib.sha256(data.read_bytes()).hexdigest())))
        return manifest

    def test_replays_preserve_review_and_conflicts(self):
        batch = self.batch(self.record)
        self.assertEqual(stage(batch, self.queue)["new"], 1)
        db = sqlite3.connect(self.queue)
        self.addCleanup(db.close)
        with db:
            db.execute("update candidate set state='held'")
        self.assertEqual(stage(batch, self.queue)["duplicates"], 1)
        self.assertEqual(stage(self.batch(self.record, suffix="csv"), self.queue)["new"], 0)
        change = {**self.record, "value": "Disputed"}
        report = stage(self.batch(change), self.queue)
        self.assertEqual(report["new"], 1)
        self.assertEqual(report["possible_conflicts"], 1)
        self.assertEqual(db.execute("select count(*) from candidate where state='held'").fetchone()[0], 1)
        self.assertEqual(db.execute("select count(*) from member").fetchone()[0], 3)

    def test_non_overlapping_periods_and_unknowns(self):
        adjacent = {**self.record, "id": "r2", "value": "Later", "start": self.record["end"], "end": ""}
        self.assertEqual(stage(self.batch(self.record, adjacent), self.queue)["possible_conflicts"], 0)
        undated = {**self.record, "id": "r3", "value": "Undated", "precision": "unknown",
                   "start": None, "end": None}
        self.assertEqual(stage(self.batch(undated), self.queue)["possible_conflicts"], 2)

    def test_invalid_batch_rolls_back(self):
        for invalid in [dict(start="1912-01-01"), dict(start="1900-02-30"),
                        dict(precision="unknown"), dict(confidence="certain"), dict(citation="")]:
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                stage(self.batch(self.record, {**self.record, **invalid}), self.queue)
        db = sqlite3.connect(self.queue)
        self.addCleanup(db.close)
        self.assertEqual(db.execute("select count(*) from candidate").fetchone()[0], 0)
        self.assertEqual(db.execute("select count(*) from delivery").fetchone()[0], 0)

    def test_checksum_and_path(self):
        path = self.batch(self.record)
        (self.root / "records.json").write_text("[]")
        with self.assertRaisesRegex(ValueError, "checksum"):
            stage(path, self.queue)
        path.write_text(json.dumps({**json.loads(path.read_text()), "data": "../records.json"}))
        with self.assertRaisesRegex(ValueError, "sibling"):
            stage(path, self.queue)

    def test_geometries(self):
        for kind, coords, valid in [
            ("Point", [0, 0], True), ("Point", [0, 91], False),
            ("LineString", [[0, 0], [1, 1]], True),
            ("Polygon", [[[0, 0], [1, 0], [1, 1], [0, 1]]], False),
            ("MultiPolygon", [[[[0, 0], [1, 0], [1, 1], [0, 0]]]], True)
        ]:
            feature = dict(type="Feature", properties=self.record, geometry=dict(type=kind, coordinates=coords))
            manifest = self.batch(feature, suffix="geojson")
            with self.subTest(kind=kind, coords=coords):
                if valid:
                    self.assertEqual(stage(manifest, self.queue)["new"], 1)
                else:
                    with self.assertRaises(ValueError):
                        stage(manifest, self.queue)
