"""Checks for the D. P. Davis sales research package (research/auction, ADR-0010)."""
import json, re, subprocess, sys, tempfile, unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
PKG = REPO / "research" / "auction"
sys.path.insert(0, str(REPO / "scripts"))
import stage  # noqa: E402


def parse_validate_report(stdout):
    """Read the JSON report validate.py prints before any ERROR lines."""
    report, _end = json.JSONDecoder().raw_decode(stdout.lstrip())
    return report


class AuctionPackage(unittest.TestCase):
    def run_tool(self, *args):
        return subprocess.run([sys.executable, *args], cwd=REPO, capture_output=True, text=True)

    def test_built_files_are_current(self):
        r = self.run_tool("research/tools/build_auction_package.py", "--check")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_manifest_stages_and_is_idempotent(self):
        with tempfile.TemporaryDirectory() as tmp:
            queue = Path(tmp) / "queue.sqlite3"
            first = stage.stage(PKG / "manifest.json", queue=queue)
            again = stage.stage(PKG / "manifest.json", queue=queue)
        n = len(json.loads((PKG / "records.json").read_text()))
        self.assertEqual((first["new"], again["new"], again["duplicates"]), (n, 0, n))

    def test_ids_stay_in_the_2201_block(self):
        for f in (PKG / "catalog").glob("*.json"):
            for row in json.loads(f.read_text()):
                self.assertRegex(row["id"], r"^[a-z]{3}-22[0-9]{2}$", f.name)

    def test_committed_images_match_their_checksums(self):
        import hashlib
        for a in json.loads((PKG / "catalog" / "assets.json").read_text()):
            lc = a.get("local_copy")
            if lc and lc.get("in_repo"):
                data = (REPO / lc["path"]).read_bytes()
                self.assertEqual(hashlib.sha256(data).hexdigest(), lc["sha256"], a["id"])
                self.assertLess(len(data), 150_000, a["id"])
                self.assertEqual(a["rights_status"], "public_domain", a["id"])

    def test_catalog_validates(self):
        r = self.run_tool("research/tools/validate.py")
        report = parse_validate_report(r.stdout)
        self.assertEqual(report["errors"], 0, r.stdout[-2000:])
        self.assertEqual(r.returncode, 0, r.stdout[-2000:] + r.stderr)

    def test_validate_report_parser_ignores_trailing_error_lines(self):
        stdout = (
            '{\n "counts": {},\n "errors": 1,\n "warnings": []\n}\n'
            "ERROR sources.json schema: [0, 'date_published'] '' does not match "
            "'^[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?$'\n"
        )
        report = parse_validate_report(stdout)
        self.assertEqual(report["errors"], 1)


if __name__ == "__main__":
    unittest.main()
