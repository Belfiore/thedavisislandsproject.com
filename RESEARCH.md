# Research handoff v1

Send one source version per folder through approved private storage. Remove personal identifiers, owner names, credentials and unnecessary contact details before delivery. Keep restricted originals in their authorized repository. Use an archival reference when copying is forbidden. Preserve the original bytes, license terms and processing log privately. Never send a production database dump.

## Prepare a delivery

Supply `manifest.json` and one sibling UTF-8 file named by `data`. Choose a JSON array of records, a CSV with headers, or a GeoJSON FeatureCollection. Record metadata goes in each Feature’s properties. Keep this script for small, normalized batches. Preserve large rasters, photographs, plans, scans, GeoPackages and shapefile bundles separately and describe them in `originals`. For source vectors, export the relevant layer to WGS84 GeoJSON with QGIS or GDAL and record the input CRS, layer, transformation and tool version.

Use this manifest template. Replace every placeholder and insert the lowercase SHA-256 of the exact file bytes from `shasum -a 256 records.json`.

```json
{
  "version": 1,
  "source": {
    "id": "<stable source key>",
    "kind": "<primary, secondary, recollection or dataset>",
    "title": "<catalog title>",
    "locator": "<URL or archival reference>",
    "rights": "<license, required credit and restrictions, or unknown>",
    "retrieved_on": "<YYYY-MM-DD>"
  },
  "data": "records.json",
  "sha256": "<64 hex digits>",
  "originals": [],
  "processing": "<steps and versions>"
}
```

For each original, add an object with `locator` and `sha256` when bytes are available. Otherwise record the reference and access constraint in `processing`. The script never fetches originals. An editor must verify their hashes and terms. Add source publication information when known.

Each record represents one claim. Supply nonempty text unless specified otherwise.

| Field | Meaning |
| --- | --- |
| `id` | Stable claim key within this source. Preserve it across revisions. |
| `subject` | Shared archive UUID or provisional cross-source key agreed with the editor. Never derive identity from an address alone. |
| `field` | Agreed assertion name, e.g. `construction`, `footprint` or `occupant`. |
| `value` | Asserted text, including units where relevant. Optional with geometry. |
| `citation` | Specific page, sheet, image identifier, feature ID or timestamp. |
| `confidence` | One of `verified`, `supported`, `approximate`, `inferred`, `recollection`, `unverified`, `unknown`. This is the submitter’s assessment. |
| `precision` | One of `day`, `month`, `year`, `decade`, `range`, `approximate`, `unknown`. |
| `start`, `end` | ISO calendar dates, inclusive then exclusive. Use null, an empty cell or omit an unknown bound. Omit both only with unknown precision. |
| Optional metadata | Preserve exact date wording as `original_date`, plus `observed_on`, `accuracy_m`, `notes` and conflicting references. |

An observation in a decade gets the whole decade as a search window. Never infer continuous existence across that window. Keep the source’s language for display. Send unresolved alternatives separately. Record new fieldwork as new evidence.

## Stage and inspect

Store the delivery under the ignored `.local/incoming/` directory. From the repository root with Python 3.9 or newer, run the following.

```sh
python3 scripts/stage.py .local/incoming/manifest.json
sqlite3 -readonly .local/review.sqlite3 'SELECT * FROM possible_conflict LIMIT 30'
sqlite3 -readonly .local/review.sqlite3 'SELECT digest, subject, field, state FROM candidate LIMIT 30'
python3 -m unittest discover -s tests -p 'test_*.py'
```

The script checks the normalized file hash, required fields, confidence vocabulary, date bounds and basic WGS84 geometry structure. Accepted shapes are Point, LineString, Polygon and MultiPolygon with two-dimensional longitude/latitude pairs. It checks ring closure. Verify topology, axis order, placement and accuracy independently before promotion.

A bad row rolls back the delivery. The local database retains manifests, candidate payloads and their links in `delivery`, `candidate` and `member`. A canonical source and row hash makes exact replays idempotent, preserving prior review state. The conflict view flags different payloads reusing a source record ID and different values for overlapping periods of the same subject and field. Unknown periods overlap conservatively. Spelling variants, different subject keys and unrecorded evidence need manual comparison.

Every new candidate starts pending. Compare with the original and the reviewed archive, resolve identities, preserve competing claims, check permissions and credit, remove private details, and record the editor’s decision. A reviewer must prepare a separate change for publication. There is no automatic promotion, remote write or website connection. See [data sources](DATA_SOURCES.md) for dataset restrictions and [data model](DATA_MODEL.md) for archive conventions.
