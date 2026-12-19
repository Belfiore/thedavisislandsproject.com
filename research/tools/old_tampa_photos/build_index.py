#!/usr/bin/env python3
"""Build the Old Tampa Photos Davis Islands index package (batch 110xx).

Reads the 24-landmark list and landmark media register, then writes:
  research/old-tampa-photos/catalog/*.json
  research/datasets/old-tampa-photos/index.json

Old Tampa Photos is all rights reserved. Assets are link-only: page URLs, never
Squarespace image files. Open-archive photographs already catalogued for the
same landmarks are cross-linked by asset id.
"""
from __future__ import annotations

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT_CATALOG = ROOT / "old-tampa-photos" / "catalog"
OUT_DATASET = ROOT / "datasets" / "old-tampa-photos"
LANDMARKS = json.loads((ROOT / "datasets" / "landmarks" / "landmarks.json").read_text())
MEDIA = list(csv.DictReader((ROOT / "datasets" / "landmarks" / "landmarks-media.csv").open()))

RIGHTS = (
    "All content on Old Tampa Photos is the property of Chip Weiner Photographic Arts "
    "and may not be used or reproduced without the author's written consent. "
    "All Rights Reserved. Link only; no image copy."
)
RETRIEVED = "2026-12-19"
INDEX_URL = "https://www.oldtampaphotos.com/old-tampa-photos-and-history-index/davis-islands"
PAGE = "https://www.oldtampaphotos.com/"

# Parcel centroid of 695 Geneva Pl from the HCPA extract of 2026-12-15.
# Old Tampa Photos names this house as the one with the greatest impact.
GENEVA = (-82.4535, 27.917517)
AIRPORT = (-82.4493889, 27.9154444)
COLISEUM = (-82.453685, 27.923681)

by_slug = {row["slug"]: row for row in LANDMARKS["landmarks"]}
media_by_lm: dict[str, list[dict]] = {}
for row in MEDIA:
    media_by_lm.setdefault(row["landmark_id"], []).append(row)


def lm_id(slug: str) -> str:
    return by_slug[slug]["id"]


def open_archive(slugs: list[str]) -> list[dict]:
    seen = set()
    out = []
    for slug in slugs:
        lid = lm_id(slug)
        for row in media_by_lm.get(lid, []):
            if row["asset_id"] in seen:
                continue
            seen.add(row["asset_id"])
            out.append(
                {
                    "asset_id": row["asset_id"],
                    "caption": row["caption"],
                    "year": int(row["year"]) if row["year"].isdigit() else None,
                    "credit_line": row["credit_line"],
                    "source_url": row["source_url"],
                    "rights_status": row["rights_status"],
                }
            )
            if len(out) >= 3:
                return out
    return out


# Each index row: title as listed, page path, associations, and a short catalog note.
ENTRIES = [
    {
        "n": 1,
        "title": "Bay Isle Building at 238 East Davis Boulevard",
        "path": "bay-isle-building-238-east-davis-boulevard",
        "date_label": "1941 and later views",
        "kind": "place",
        "landmarks": ["the-village-east-davis-blvd"],
        "gazetteer": ["gaz-106", "gaz-107"],
        "places": ["bay-isle-building"],
        "buildings": ["bld-0005"],
        "subjects": ["bld-0005"],
        "note": "The page shows Burgert Brothers views of the Bay Isle Building and a 2020 photograph of Fountain Square.",
    },
    {
        "n": 2,
        "title": "Berkley Preparatory School front",
        "path": "berkeley-preparatory-school-davis-islands",
        "date_label": "1936 hotel view; later campus",
        "kind": "place",
        "landmarks": [],
        "gazetteer": ["gaz-053", "gaz-026"],
        "places": [],
        "buildings": ["bld-4202"],
        "subjects": ["bld-4202"],
        "note": "The page records Berkeley Preparatory School's 1962 purchase of the Davis Islands Hotel and Islands Club at 102 Biscayne Ave.",
    },
    {
        "n": 3,
        "title": "Hotel Biscayne, 100-106 Biscayne Avenue",
        "path": "biscayne-hotel-100-106-biscayne-avenue",
        "date_label": "1936",
        "kind": "place",
        "landmarks": [],
        "gazetteer": ["gaz-026"],
        "places": [],
        "buildings": ["bld-4202"],
        "subjects": ["bld-4202"],
        "note": "Burgert Brothers 1936 view of Hotel Biscayne, later Casa del Mirasol.",
    },
    {
        "n": 4,
        "title": "Boats in the Mirasol Hotel Yacht Basin",
        "path": "boats-in-the-mirasol-hotel-yacht-basin",
        "date_label": "1928",
        "kind": "place",
        "landmarks": ["hotel-mirasol", "marjorie-park-marina"],
        "gazetteer": ["gaz-022", "gaz-011"],
        "places": [],
        "buildings": ["bld-0007"],
        "subjects": ["bld-0007"],
        "note": "The Burgert ledger titles the 1928 photograph as the Mirasol Yacht Basin. Old Tampa Photos argues the basin is Marjorie Park's, with the Mirasol in the background. Both associations are kept.",
        "conflict": True,
    },
    {
        "n": 5,
        "title": "The Cat Man boat between Tampa General and Bayshore Blvd.",
        "path": "the-cat-man-barge-in-front-of-tampa-general",
        "date_label": "circa 1970",
        "kind": "place",
        "landmarks": ["tampa-general-hospital"],
        "gazetteer": ["gaz-057"],
        "places": [],
        "buildings": ["bld-0009"],
        "subjects": ["bld-0009"],
        "note": "Gandy Collection view of Gerhard Stiller's boat moored between Tampa General Hospital and Bayshore Boulevard.",
    },
    {
        "n": 6,
        "title": "View of Davis Boulevard looking northwest towards Hyde Park, from the Palace of Florence",
        "path": "davis-boulevard-looking-northwest-towards-hyde-park",
        "date_label": "1926",
        "kind": "place",
        "landmarks": [
            "palace-of-florence",
            "venetian-apartments",
            "spanish-apartments",
            "dp-davis-administration-building",
        ],
        "gazetteer": ["gaz-023", "gaz-028", "gaz-025", "gaz-051", "gaz-030"],
        "places": [],
        "buildings": ["bld-0008"],
        "subjects": ["bld-0008"],
        "note": "1926 view from the Palace of Florence along Davis Boulevard, naming the Royal Poinciana, Administration Building, Spanish Apartments and Venetian Apartments.",
    },
    {
        "n": 7,
        "title": "Davis Islands Coliseum",
        "path": "davis-islands-coliseum",
        "date_label": "Hampton Dunn Collection",
        "kind": "place",
        "landmarks": ["davis-islands-coliseum"],
        "gazetteer": ["gaz-039"],
        "places": [],
        "buildings": ["bld-0006"],
        "subjects": ["bld-0006"],
        "note": "Coliseum compilation, including the 15 December 1925 opening.",
    },
    {
        "n": 8,
        "title": "Davis Islands Country Club, Bosphorus and Ithaca Avenues, front facade with circular driveway",
        "path": "davis-islands-country-club",
        "date_label": "clubhouse views",
        "kind": "place",
        "landmarks": ["davis-islands-country-club"],
        "gazetteer": ["gaz-040"],
        "places": [],
        "buildings": ["bld-9503"],
        "subjects": ["bld-9503"],
        "note": "Country Club clubhouse at Bosphorus and Ithaca Avenues.",
    },
    {
        "n": 9,
        "title": "Davis Islands Fire Station No 17, 601 E Davis Blvd.",
        "path": "davis-islands-fire-station-601-e-davis-blvd",
        "date_label": "1973",
        "kind": "place",
        "landmarks": ["tampa-fire-station-17"],
        "gazetteer": ["gaz-059"],
        "places": [],
        "buildings": ["bld-9506"],
        "subjects": ["bld-9506"],
        "note": "Gandy Collection 1973 view of Fire Station No. 17.",
    },
    {
        "n": 10,
        "title": "Davis Island Garden Club, 81 Columbia Drive",
        "path": "davis-island-garden-club-81-columbia-drive",
        "date_label": "1958",
        "kind": "place",
        "landmarks": ["davis-islands-garden-club"],
        "gazetteer": ["gaz-042"],
        "places": [],
        "buildings": ["bld-9309"],
        "subjects": ["plc-9307"],
        "note": "Burgert Brothers 1958 view of the Garden Club at 81 Columbia Drive.",
    },
    {
        "n": 11,
        "title": "Davis Islands Garage, 6 Columbia Dr",
        "path": "davis-islands-garage-6-columbia-drive",
        "date_label": "1927",
        "kind": "place",
        "landmarks": [],
        "gazetteer": ["gaz-109"],
        "places": [],
        "buildings": ["bld-0016"],
        "subjects": ["bld-0016"],
        "note": "Burgert Brothers 1927 view of the Davis Islands Garage.",
    },
    {
        "n": 12,
        "title": "Davis Island Hardware interior",
        "path": "davis-islands-hardware-store",
        "date_label": "circa late 1960s",
        "kind": "place",
        "landmarks": ["the-village-east-davis-blvd"],
        "gazetteer": ["gaz-111"],
        "places": [],
        "buildings": ["bld-0026"],
        "subjects": ["bld-0026"],
        "note": "Gandy Collection interior of the hardware store. The page title gives 231 E Davis Blvd; the URL and Village record use 221 E Davis Blvd.",
    },
    {
        "n": 13,
        "title": "Davis Islands Motor Hotel",
        "path": "davis-islands-motor-hotel-and-islands-club",
        "date_label": "Gandy Collection",
        "kind": "place",
        "landmarks": ["palmerin-hotel"],
        "gazetteer": ["gaz-027"],
        "places": [],
        "buildings": ["bld-0015"],
        "subjects": ["bld-0015"],
        "note": "The Palmerin Hotel at 115 E Davis Blvd, later the Davis Islands Motor Hotel and Islands Club.",
    },
    {
        "n": 14,
        "title": "Davis Islands Pharmacy circa 1972",
        "path": "davis-islands-pharmacy",
        "date_label": "circa 1972",
        "kind": "place",
        "landmarks": ["the-village-east-davis-blvd"],
        "gazetteer": ["gaz-085", "gaz-060"],
        "places": ["232-east-davis"],
        "buildings": ["bld-0028"],
        "subjects": ["bld-0028"],
        "note": "Gandy Collection view of Davis Islands Pharmacy at 232 E Davis Blvd, captioned circa 1972.",
    },
    {
        "n": 15,
        "title": "Davis Islands Tennis Club",
        "path": "davis-islands-tennis-club",
        "date_label": "1925",
        "kind": "place",
        "landmarks": ["sandra-freedman-tennis-complex"],
        "gazetteer": ["gaz-006"],
        "places": [],
        "buildings": ["bld-0004"],
        "subjects": ["bld-0004"],
        "note": "Burgert Brothers 1925 view of the Tennis Club at 15 Columbia Drive, the predecessor of the Sandra W. Freedman Tennis Complex.",
    },
    {
        "n": 16,
        "title": "Davis Islands sales brochure circa 1925",
        "path": "davis-islands-sales-brochure-1924",
        "date_label": "1924",
        "kind": "place",
        "landmarks": ["dp-davis-administration-building", "the-village-east-davis-blvd"],
        "gazetteer": ["gaz-051"],
        "places": [],
        "buildings": ["bld-0003"],
        "subjects": ["bld-0003"],
        "note": "Photographs of the Hillsborough County Library Archives sales brochure. The index titles it circa 1925; the page title is 1924.",
    },
    {
        "n": 17,
        "title": "Davis Islands Swimming Pool garden entrance with diver standing on diving tower",
        "path": "davis-islands-swimming-pool",
        "date_label": "1932",
        "kind": "place",
        "landmarks": ["roy-jenkins-pool"],
        "gazetteer": ["gaz-005"],
        "places": ["roy-jenkins-pool"],
        "buildings": ["bld-0010"],
        "subjects": ["bld-0010"],
        "note": "Burgert Brothers 1932 view of the swimming pool garden entrance and diving tower.",
    },
    {
        "n": 18,
        "title": "Davis Islands Super market",
        "path": "davis-islands-supermarket",
        "date_label": "circa mid-1960s",
        "kind": "place",
        "landmarks": ["the-village-east-davis-blvd"],
        "gazetteer": ["gaz-108"],
        "places": [],
        "buildings": ["bld-0031"],
        "subjects": ["bld-0031"],
        "note": "Gandy Collection view of Pete's Davis Island Supermarket at 304 E Davis Blvd.",
    },
    {
        "n": 19,
        "title": "Davis Islands Yacht Club, 1315 Severn Ave",
        "path": "davis-islands-yacht-club-1315-severn-ave",
        "date_label": "circa 1980s",
        "kind": "place",
        "landmarks": ["davis-island-yacht-club"],
        "gazetteer": ["gaz-043", "gaz-012"],
        "places": [],
        "buildings": ["bld-9306"],
        "subjects": ["plc-9302"],
        "note": "Gandy Collection view of the Davis Islands Yacht Club at 1315 Severn Ave.",
    },
    {
        "n": 20,
        "title": "Flora-Dora Apartments, 74 Davis Boulevard",
        "path": "flora-dora-apartments",
        "date_label": "1930",
        "kind": "place",
        "landmarks": [],
        "gazetteer": ["gaz-031"],
        "places": [],
        "buildings": [],
        "subjects": ["plc-0004"],
        "note": "Burgert Brothers 1930 view of the Flora-Dora Apartments at 74 Davis Boulevard. The gazetteer has no sourced coordinate for this building.",
    },
    {
        "n": 21,
        "title": "Crash of McDonnell Douglas F-4c Phantom II on Davis Islands May 26, 1966",
        "path": "mcdonnell-douglas-f-4c-phantom-ii-crash-on-davis-islands-1966",
        "date_label": "26 May 1966",
        "kind": "event",
        "landmarks": [],
        "gazetteer": [],
        "places": [],
        "buildings": [],
        "subjects": ["evt-11001"],
        "events": ["evt-11001"],
        "note": "Gandy Collection photograph of the F-4C crash. Old Tampa Photos places the damage on Geneva Place near Jamaica Avenue, with the greatest impact at 695 Geneva Place.",
    },
    {
        "n": 22,
        "title": "Mirasol Hotel at 86 Davis Boulevard",
        "path": "mirasol-hotel-86-davis-boulevard",
        "date_label": "1926",
        "kind": "place",
        "landmarks": ["hotel-mirasol"],
        "gazetteer": ["gaz-022"],
        "places": [],
        "buildings": ["bld-0007"],
        "subjects": ["bld-0007"],
        "note": "Burgert Brothers 1926 front view of the Mirasol Hotel.",
    },
    {
        "n": 23,
        "title": "Palace of Florence Apartment Hotel, 45 Davis Blvd",
        "path": "palace-of-florence-apartments",
        "date_label": "1926",
        "kind": "place",
        "landmarks": ["palace-of-florence"],
        "gazetteer": ["gaz-023"],
        "places": [],
        "buildings": ["bld-0008"],
        "subjects": ["bld-0008"],
        "note": "Burgert Brothers 1926 side view of the Palace of Florence.",
    },
    {
        "n": 24,
        "title": "Peter O. Knight Airport, Davis Islands",
        "path": "peter-o-knight-airport-on-davis-islands",
        "date_label": "1938",
        "kind": "place",
        "landmarks": ["peter-o-knight-airport"],
        "gazetteer": ["gaz-064"],
        "places": ["peter-o-knight-airport"],
        "buildings": ["bld-0012"],
        "subjects": ["bld-0012"],
        "note": "Burgert Brothers 1938 view of Peter O. Knight Airport.",
    },
    {
        "n": 25,
        "title": "Phosphate elevator on Seddon Island, viewed from Davis island.",
        "path": "phosphate-elevator-on-seddon-island",
        "date_label": "1947",
        "kind": "place",
        "landmarks": [],
        "gazetteer": ["gaz-018"],
        "places": [],
        "buildings": [],
        "subjects": ["plc-10004"],
        "note": "Burgert Brothers 1947 view from Davis Islands of the phosphate elevator on Seddon Island, across Seddon Channel.",
    },
    {
        "n": 26,
        "title": "Suncoast Ritz- Formerly the Boulevard Apartments, 58 Davis Blvd",
        "path": "suncoast-ritz-formerly-the-boulevard-apartments-58-davis-blvd",
        "date_label": "circa 1970s",
        "kind": "place",
        "landmarks": [],
        "gazetteer": ["gaz-029"],
        "places": [],
        "buildings": [],
        "subjects": ["plc-0004"],
        "note": "Gandy Collection view of the Suncoast Ritz, formerly the Boulevard Apartments, at 58 Davis Blvd.",
    },
    {
        "n": 27,
        "title": "Tampa General/Municipal Hospital aerial",
        "path": "tampa-general/-municipal-hospital-aerial",
        "date_label": "1946",
        "kind": "place",
        "landmarks": ["tampa-general-hospital"],
        "gazetteer": ["gaz-057"],
        "places": [],
        "buildings": ["bld-0009"],
        "subjects": ["bld-0009"],
        "note": "Burgert Brothers 1946 aerial of Municipal Hospital and the downtown waterfront.",
    },
    {
        "n": 28,
        "title": "Tampa Municipal Hospital- Tampa General, Davis Islands",
        "path": "tampa-municipal-hospital-davis-islands",
        "date_label": "1934",
        "kind": "place",
        "landmarks": ["tampa-general-hospital"],
        "gazetteer": ["gaz-057"],
        "places": [],
        "buildings": ["bld-0009"],
        "subjects": ["bld-0009"],
        "note": "Burgert Brothers 1934 view of Tampa Municipal Hospital from Hillsborough Bay.",
    },
    {
        "n": 29,
        "title": "Tampa Police Department helicopter crash",
        "path": "tampa-police-department-helicopter-crash-1971",
        "date_label": "25 February 1971",
        "kind": "event",
        "landmarks": ["peter-o-knight-airport"],
        "gazetteer": ["gaz-064"],
        "places": ["peter-o-knight-airport"],
        "buildings": ["bld-0012"],
        "subjects": ["evt-11002"],
        "events": ["evt-11002"],
        "note": "Gandy Collection photograph of the Tampa Police Hughes 269B crash at Peter O. Knight Airport on 25 February 1971.",
    },
    {
        "n": 30,
        "title": "Proposed Yacht Club Section of Davis Islands from the 1920s",
        "path": "david-p-davis-yacht-club-section-davis-islands",
        "date_label": "1920s plan",
        "kind": "place",
        "landmarks": ["davis-island-yacht-club"],
        "gazetteer": ["gaz-043"],
        "places": [],
        "buildings": [],
        "subjects": ["plc-11002"],
        "note": "Promotional map of the planned Yacht Club Section, which was never built. The later Davis Islands Yacht Club stands at the south tip of the island.",
        "asset_type": "map",
    },
    {
        "n": 31,
        "title": "Venetian Apartments, 2 Davis Blvd.",
        "path": "venetian-apartments-2-davis-blvd",
        "date_label": "circa early 1960s",
        "kind": "place",
        "landmarks": ["venetian-apartments"],
        "gazetteer": ["gaz-028"],
        "places": [],
        "buildings": ["bld-9502"],
        "subjects": ["bld-9502"],
        "note": "Gandy Collection view of the Venetian Apartments, captioned on the page as the Valencia Apartments bay side.",
    },
]


def source(id_, title, url, notes=""):
    return {
        "id": id_,
        "title": title,
        "creator": "Chip Weiner",
        "publisher": "Old Tampa Photos",
        "date_published": None,
        "source_type": "web article",
        "kind": "secondary",
        "tier": "C",
        "url": url,
        "repository": "Old Tampa Photos (oldtampaphotos.com)",
        "identifier": url.rsplit("/", 1)[-1],
        "access_status": "examined",
        "rights": RIGHTS,
        "retrieved_on": RETRIEVED,
        "examined_scope": "Page title, captions, dates and location statements. Images not downloaded.",
        "reliability_notes": notes
        or "Local photo-history compilation. Underlying photographs are often Burgert Brothers (HCPLC) or Gandy (USF). Cite and link only.",
    }


def main():
    sources = [
        source(
            "src-11001",
            "Davis Islands Vintage Photos (Old Tampa Photos index)",
            INDEX_URL,
            "Index of 31 Davis Islands photograph pages. All Rights Reserved.",
        )
    ]
    assets = []
    claims = []
    public_entries = []

    for entry in ENTRIES:
        n = entry["n"]
        src_id = f"src-{11001 + n}"
        ast_id = f"ast-{11000 + n}"
        clm_id = f"clm-{11000 + n}"
        url = PAGE + entry["path"]
        sources.append(source(src_id, entry["title"] + " (Old Tampa Photos)", url, entry["note"]))
        assets.append(
            {
                "id": ast_id,
                "asset_type": entry.get("asset_type", "photograph"),
                "title": entry["title"],
                "creator": "See Old Tampa Photos caption; page compilation by Chip Weiner",
                "date_as_cataloged": None,
                "date_assessment": entry["date_label"] + ". Date as given on the Old Tampa Photos page.",
                "source_refs": ["src-11001", src_id],
                "repository": "Old Tampa Photos (oldtampaphotos.com)",
                "repository_identifier": entry["path"],
                "url": url,
                "rights_status": "in_copyright",
                "rights_statement": RIGHTS,
                "local_copy": {"in_repo": False},
                "landmark_slugs": entry["landmarks"],
                "gazetteer_ids": entry["gazetteer"],
                "place_slugs": entry["places"],
                "building_refs": entry["buildings"],
                "event_refs": entry.get("events", []),
                "notes": entry["note"],
            }
        )
        claims.append(
            {
                "id": clm_id,
                "subject": entry["subjects"][0],
                "predicate": "old_tampa_photos_index_entry",
                "value": entry["title"] + ". " + entry["note"],
                "start": None,
                "end": None,
                "precision": "unknown",
                "evidence_class": "unverified_assertion",
                "confidence": "unverified",
                "source_refs": [src_id, "src-11001"],
                "citation": "Old Tampa Photos, " + entry["title"] + ", " + url,
                "notes": "Secondary compilation. Location association follows the page title and the project's existing place records.",
                "recorded_on": RETRIEVED,
                "recorded_by": "old-tampa-photos index pass",
            }
        )
        public_entries.append(
            {
                "id": f"otp-{n:02d}",
                "asset_id": ast_id,
                "source_id": src_id,
                "claim_id": clm_id,
                "title": entry["title"],
                "page_url": url,
                "date_label": entry["date_label"],
                "kind": entry["kind"],
                "credit": "Old Tampa Photos · Chip Weiner Photographic Arts. All rights reserved. Link only.",
                "rights": "link_only",
                "landmark_slugs": entry["landmarks"],
                "gazetteer_ids": entry["gazetteer"],
                "place_slugs": entry["places"],
                "building_ids": entry["buildings"],
                "event_ids": entry.get("events", []),
                "note": entry["note"],
                "open_archive": open_archive(entry["landmarks"]),
            }
        )

    claims.append(
        {
            "id": "clm-11032",
            "subject": "ast-11004",
            "predicate": "caption_location_conflict",
            "value": "The Burgert ledger titles the 1928 photograph 'View of boats and Mirasol Yacht Basin'. Old Tampa Photos states that the basin is Marjorie Park's yacht basin, with the Mirasol in the background, and that the Mirasol's own basin lay on the west side of the hotel.",
            "start": "1928",
            "end": "1929",
            "precision": "year",
            "evidence_class": "unverified_assertion",
            "confidence": "unverified",
            "source_refs": ["src-11005"],
            "citation": "Old Tampa Photos, Boats in the Mirasol Hotel Yacht Basin",
            "notes": "Conflicting location evidence is preserved. The entry is associated with both Hotel Mirasol and Marjorie Park Marina.",
            "recorded_on": RETRIEVED,
        }
    )
    claims.append(
        {
            "id": "clm-11033",
            "subject": "evt-11001",
            "predicate": "crash_location",
            "value": "Old Tampa Photos states that the F-4C crash damaged five houses on Geneva Place, close to Jamaica Avenue, and that 695 Geneva Place took the greatest impact.",
            "start": "1966-05-26",
            "end": "1966-05-27",
            "precision": "day",
            "evidence_class": "unverified_assertion",
            "confidence": "unverified",
            "source_refs": ["src-11022"],
            "citation": "Old Tampa Photos, McDonnell Douglas F-4C Phantom II crash on Davis Islands, 1966",
            "notes": "The map pin uses the HCPA parcel centroid of 695 Geneva Pl, not a surveyed crash point.",
            "recorded_on": RETRIEVED,
        }
    )
    sources.extend(
        [
            source(
                "src-11033",
                "McDonnell Douglas F-4C Phantom II crash on Davis Islands, 1966 (Old Tampa Photos, Squarespace address)",
                "https://oldtampaphotos.squarespace.com/mcdonnell-douglas-f-4c-phantom-ii-crash-on-davis-islands-1966",
                "Same compilation as src-11022. Cited at the address the owner supplied.",
            ),
            {
                "id": "src-11034",
                "title": "F-4C Phantom II Wreckage in Front of Davis Islands Home",
                "creator": "George Skip Gandy IV",
                "publisher": "University of South Florida Digital Commons",
                "date_published": "1966-05-26",
                "source_type": "photograph",
                "kind": "primary",
                "tier": "A",
                "url": "https://digitalcommons.usf.edu/gandy_commercial/251/",
                "repository": "Gandy Commercial and Aerial Photography Collection, USF Libraries",
                "identifier": "gandy_commercial/251",
                "access_status": "examined",
                "rights": "CC BY-NC 3.0. Credit George Skip Gandy IV, Gandy Collection, Courtesy of the University of South Florida. Show from the USF address; do not copy into Git.",
                "retrieved_on": RETRIEVED,
                "examined_scope": "Item page, date, abstract naming 695 Geneva Place, licence and preview image.",
                "reliability_notes": "USF abstract says the aircraft went down shortly after takeoff from MacDill. Old Tampa Photos describes a training mission and trouble on board.",
            },
            {
                "id": "src-11035",
                "title": "F-4C Phantom II Tail Section Wreckage on Davis Islands",
                "creator": "George Skip Gandy IV",
                "publisher": "University of South Florida Digital Commons",
                "date_published": "1966-05-26",
                "source_type": "photograph",
                "kind": "primary",
                "tier": "A",
                "url": "https://digitalcommons.usf.edu/gandy_commercial/250/",
                "repository": "Gandy Commercial and Aerial Photography Collection, USF Libraries",
                "identifier": "gandy_commercial/250",
                "access_status": "examined",
                "rights": "CC BY-NC 3.0. Credit George Skip Gandy IV, Gandy Collection, Courtesy of the University of South Florida. Show from the USF address; do not copy into Git.",
                "retrieved_on": RETRIEVED,
                "examined_scope": "Item page, date, abstract naming 695 Geneva Place, licence and preview image.",
                "reliability_notes": "",
            },
            {
                "id": "src-11036",
                "title": "F-4C Phantom II Wreckage at Davis Islands Residence",
                "creator": "George Skip Gandy IV",
                "publisher": "University of South Florida Digital Commons",
                "date_published": "1966-05-26",
                "source_type": "photograph",
                "kind": "primary",
                "tier": "A",
                "url": "https://digitalcommons.usf.edu/gandy_commercial/246/",
                "repository": "Gandy Commercial and Aerial Photography Collection, USF Libraries",
                "identifier": "gandy_commercial/246",
                "access_status": "examined",
                "rights": "CC BY-NC 3.0. Credit George Skip Gandy IV, Gandy Collection, Courtesy of the University of South Florida. Show from the USF address; do not copy into Git.",
                "retrieved_on": RETRIEVED,
                "examined_scope": "Item page, date, abstract naming 695 Geneva Place, licence and preview image.",
                "reliability_notes": "",
            },
        ]
    )
    assets.extend(
        [
            {
                "id": "ast-11032",
                "asset_type": "photograph",
                "title": "F-4C Phantom II Wreckage in Front of Davis Islands Home",
                "creator": "George Skip Gandy IV",
                "date_as_cataloged": "1966-05-26",
                "date_assessment": "USF creation date 5-26-1966.",
                "source_refs": ["src-11034"],
                "repository": "University of South Florida Digital Commons",
                "repository_identifier": "gandy_commercial/251",
                "url": "https://digitalcommons.usf.edu/gandy_commercial/251/",
                "preview_url": "https://digitalcommons.usf.edu/gandy_commercial/1250/preview.jpg",
                "rights_status": "CC BY-NC 3.0",
                "rights_statement": "Creative Commons Attribution-Noncommercial 3.0. George Skip Gandy IV, Gandy Collection, Courtesy of the University of South Florida.",
                "local_copy": {"in_repo": False},
            },
            {
                "id": "ast-11033",
                "asset_type": "photograph",
                "title": "F-4C Phantom II Tail Section Wreckage on Davis Islands",
                "creator": "George Skip Gandy IV",
                "date_as_cataloged": "1966-05-26",
                "date_assessment": "USF creation date 5-26-1966.",
                "source_refs": ["src-11035"],
                "repository": "University of South Florida Digital Commons",
                "repository_identifier": "gandy_commercial/250",
                "url": "https://digitalcommons.usf.edu/gandy_commercial/250/",
                "preview_url": "https://digitalcommons.usf.edu/gandy_commercial/1249/preview.jpg",
                "rights_status": "CC BY-NC 3.0",
                "rights_statement": "Creative Commons Attribution-Noncommercial 3.0. George Skip Gandy IV, Gandy Collection, Courtesy of the University of South Florida.",
                "local_copy": {"in_repo": False},
            },
            {
                "id": "ast-11034",
                "asset_type": "photograph",
                "title": "F-4C Phantom II Wreckage at Davis Islands Residence",
                "creator": "George Skip Gandy IV",
                "date_as_cataloged": "1966-05-26",
                "date_assessment": "USF creation date 5-26-1966.",
                "source_refs": ["src-11036"],
                "repository": "University of South Florida Digital Commons",
                "repository_identifier": "gandy_commercial/246",
                "url": "https://digitalcommons.usf.edu/gandy_commercial/246/",
                "preview_url": "https://digitalcommons.usf.edu/gandy_commercial/1245/preview.jpg",
                "rights_status": "CC BY-NC 3.0",
                "rights_statement": "Creative Commons Attribution-Noncommercial 3.0. George Skip Gandy IV, Gandy Collection, Courtesy of the University of South Florida.",
                "local_copy": {"in_repo": False},
            },
        ]
    )
    claims.extend(
        [
            {
                "id": "clm-11035",
                "subject": "evt-11001",
                "predicate": "crash_time_and_aircraft",
                "value": "On May 26, 1966, around 8:00 AM, a McDonnell Douglas F-4C Phantom II on a training mission from MacDill Air Force Base developed trouble on board and crashed on Davis Islands.",
                "start": "1966-05-26",
                "end": "1966-05-27",
                "precision": "day",
                "evidence_class": "unverified_assertion",
                "confidence": "unverified",
                "source_refs": ["src-11022", "src-11033"],
                "citation": "Old Tampa Photos, McDonnell Douglas F-4C Phantom II crash on Davis Islands, 1966",
                "notes": "USF Gandy abstracts instead say the aircraft went down shortly after takeoff from MacDill.",
                "recorded_on": RETRIEVED,
            },
            {
                "id": "clm-11036",
                "subject": "evt-11001",
                "predicate": "ejection",
                "value": "Both pilots stayed with the aircraft as long as they could, then ejected and landed at the tip of Hookers Point.",
                "start": "1966-05-26",
                "end": "1966-05-27",
                "precision": "day",
                "evidence_class": "unverified_assertion",
                "confidence": "unverified",
                "source_refs": ["src-11022", "src-11033"],
                "citation": "Old Tampa Photos, McDonnell Douglas F-4C Phantom II crash on Davis Islands, 1966",
                "recorded_on": RETRIEVED,
            },
            {
                "id": "clm-11037",
                "subject": "evt-11001",
                "predicate": "pilot_injuries_newspaper",
                "value": "Contemporary newspaper reports stated that both pilots suffered only slight back injuries.",
                "start": "1966-05-26",
                "end": "1966-05-27",
                "precision": "day",
                "evidence_class": "unverified_assertion",
                "confidence": "unverified",
                "source_refs": ["src-11022", "src-11033"],
                "citation": "Old Tampa Photos, summarizing contemporary newspaper reports",
                "conflict_refs": ["cfl-1101"],
                "recorded_on": RETRIEVED,
            },
            {
                "id": "clm-11038",
                "subject": "evt-11001",
                "predicate": "houses_damaged",
                "value": "The crash damaged five homes on Geneva Place near Jamaica Avenue, with the greatest impact at 695 Geneva Place. No residents were home or injured, and all five homes were repaired.",
                "start": "1966-05-26",
                "end": "1966-05-27",
                "precision": "day",
                "evidence_class": "unverified_assertion",
                "confidence": "unverified",
                "source_refs": ["src-11022", "src-11033", "src-11034"],
                "citation": "Old Tampa Photos; USF Gandy Collection item 251 naming 695 Geneva Place",
                "notes": "The map pin is the HCPA parcel centroid of 695 Geneva Pl.",
                "recorded_on": RETRIEVED,
            },
            {
                "id": "clm-11039",
                "subject": "plc-11001",
                "predicate": "later_demolition",
                "value": "695 Geneva Place stood until early 2025, when it was demolished after Hurricane Helene storm-surge flooding in October 2024.",
                "start": "2025",
                "end": "2026",
                "precision": "year",
                "evidence_class": "unverified_assertion",
                "confidence": "unverified",
                "source_refs": ["src-11022", "src-11033"],
                "citation": "Old Tampa Photos, McDonnell Douglas F-4C Phantom II crash on Davis Islands, 1966",
                "recorded_on": RETRIEVED,
            },
            {
                "id": "clm-11040",
                "subject": "evt-11001",
                "predicate": "officials_at_scene",
                "value": "U.S. Air Force Brigadier General Frank J. Collins met with Tampa Police Department officials at the crash scene.",
                "start": "1966-05-26",
                "end": "1966-05-27",
                "precision": "day",
                "evidence_class": "unverified_assertion",
                "confidence": "unverified",
                "source_refs": ["src-11022", "src-11033"],
                "citation": "Old Tampa Photos, McDonnell Douglas F-4C Phantom II crash on Davis Islands, 1966",
                "recorded_on": RETRIEVED,
            },
            {
                "id": "clm-11041",
                "subject": "evt-11001",
                "predicate": "gandy_photographs",
                "value": "George Skip Gandy IV photographed the crash wreckage at 695 Geneva Place on May 26, 1966. The University of South Florida Digital Commons publishes those photographs under CC BY-NC 3.0.",
                "start": "1966-05-26",
                "end": "1966-05-27",
                "precision": "day",
                "evidence_class": "corroborated_fact",
                "confidence": "supported",
                "source_refs": ["src-11034", "src-11035", "src-11036"],
                "citation": "USF Digital Commons, Gandy Commercial, items 246, 250 and 251",
                "recorded_on": RETRIEVED,
            },
            {
                "id": "clm-11042",
                "subject": "evt-11001",
                "predicate": "pilot_injuries_family",
                "value": "The co-pilot's daughter later said her father sustained a broken neck, a broken back on landing, and permanent nerve damage in his right shoulder.",
                "start": "1966-05-26",
                "end": None,
                "precision": "day",
                "evidence_class": "community_recollection",
                "confidence": "recollection",
                "source_refs": ["src-11022", "src-11033"],
                "citation": "Old Tampa Photos, reporting a later message from the co-pilot's daughter",
                "conflict_refs": ["cfl-1101"],
                "recorded_on": RETRIEVED,
            },
        ]
    )
    claims.append(
        {
            "id": "clm-11034",
            "subject": "evt-11002",
            "predicate": "crash_location",
            "value": "Old Tampa Photos states that a Tampa Police Department Hughes 269B helicopter crashed at Peter O. Knight Airport during training on 25 February 1971.",
            "start": "1971-02-25",
            "end": "1971-02-26",
            "precision": "day",
            "evidence_class": "unverified_assertion",
            "confidence": "unverified",
            "source_refs": ["src-11030"],
            "citation": "Old Tampa Photos, Tampa Police Department helicopter crash 1971",
            "notes": "The map pin uses the airport landmark coordinate.",
            "recorded_on": RETRIEVED,
        }
    )

    events = [
        {
            "id": "evt-11001",
            "title": "McDonnell Douglas F-4C Phantom II crash on Davis Islands",
            "start": "1966-05-26",
            "end": "1966-05-27",
            "precision": "day",
            "source_refs": ["src-11022"],
            "claim_refs": ["clm-11021", "clm-11033"],
            "place_refs": ["plc-11001"],
        },
        {
            "id": "evt-11002",
            "title": "Tampa Police Department helicopter crash at Peter O. Knight Airport",
            "start": "1971-02-25",
            "end": "1971-02-26",
            "precision": "day",
            "source_refs": ["src-11030"],
            "claim_refs": ["clm-11029", "clm-11034"],
        },
        {
            "id": "evt-11003",
            "title": "Air Force C-17 lands at Peter O. Knight Airport instead of MacDill",
            "start": "2012-07-20",
            "end": "2012-07-21",
            "precision": "day",
            "source_refs": ["src-8286", "src-8288", "src-8289"],
            "claim_refs": ["clm-8286"],
        },
        {
            "id": "evt-11004",
            "title": "Davis Islands Coliseum destroyed by night fire",
            "start": "1967-01-26",
            "end": "1967-01-27",
            "precision": "day",
            "source_refs": ["src-9504", "src-9513"],
            "claim_refs": [],
        },
    ]

    places = [
        {
            "id": "plc-11001",
            "name": "F-4C crash site, Geneva Place near Jamaica Avenue",
            "place_type": "event_site",
            "existence": {
                "start": "1966-05-26",
                "end": "1966-05-27",
                "precision": "day",
                "note": "Residential block named by Old Tampa Photos. The pin is the parcel centroid of 695 Geneva Pl.",
            },
        },
        {
            "id": "plc-11002",
            "name": "Proposed Yacht Club Section of Davis Islands",
            "place_type": "planned_district",
            "existence": {
                "start": "1924",
                "end": "1927",
                "precision": "approximate",
                "note": "Shown on 1920s promotional material. Never built. No sourced coordinate for the planned district.",
            },
        },
    ]

    public_events = [
        {
            "id": "evt-11001",
            "slug": "f-4c-phantom-crash-1966",
            "name": "F-4C Phantom II crash on Davis Islands",
            "date_label": "26 May 1966, about 8:00 AM",
            "years": "1966",
            "address": "695 Geneva Place",
            "point": [GENEVA[0], GENEVA[1]],
            "precision": "parcel_centroid",
            "description": "A MacDill F-4C Phantom II crashed at 695 Geneva Place after the crew ejected. Five houses on Geneva Place were damaged. No residents were home.",
            "landmark_slugs": [],
            "otp_ids": ["otp-21"],
            "sources": [
                {
                    "id": "src-11022",
                    "title": "Crash of McDonnell Douglas F-4C Phantom II on Davis Islands, May 26, 1966 (Old Tampa Photos)",
                    "url": PAGE + "mcdonnell-douglas-f-4c-phantom-ii-crash-on-davis-islands-1966",
                }
            ],
        },
        {
            "id": "evt-11002",
            "slug": "tampa-police-helicopter-crash-1971",
            "name": "Tampa Police Department helicopter crash",
            "date_label": "25 February 1971",
            "years": "1971",
            "address": "Peter O. Knight Airport",
            "point": [AIRPORT[0], AIRPORT[1]],
            "precision": "faa_arp",
            "description": "A Tampa Police Hughes 269B crashed at Peter O. Knight Airport during a training autorotation. Neither pilot was seriously injured.",
            "landmark_slugs": ["peter-o-knight-airport"],
            "otp_ids": ["otp-29"],
            "sources": [
                {
                    "id": "src-11030",
                    "title": "Tampa Police Department helicopter crash, 1971 (Old Tampa Photos)",
                    "url": PAGE + "tampa-police-department-helicopter-crash-1971",
                }
            ],
        },
        {
            "id": "evt-11003",
            "slug": "c-17-wrong-airport-landing-2012",
            "name": "C-17 landing at Peter O. Knight Airport",
            "date_label": "20 July 2012",
            "years": "2012",
            "address": "Peter O. Knight Airport",
            "point": [AIRPORT[0], AIRPORT[1]],
            "precision": "faa_arp",
            "description": "An Air Force C-17 intended for MacDill landed at Peter O. Knight Airport. Contemporary reports counted 23 passengers and 19 crew.",
            "landmark_slugs": ["peter-o-knight-airport"],
            "otp_ids": [],
            "sources": [
                {
                    "id": "src-8286",
                    "title": "A Military Cargo Plane Mistakenly Lands on a Civilian Airfield",
                    "url": "https://www.wusf.org/american-homefront/2012-07-20/a-military-cargo-plane-mistakenly-lands-on-a-civilian-airfield",
                },
                {
                    "id": "src-8288",
                    "title": "Military Plane Inadvertently Lands at Peter O. Knight",
                    "url": "https://patch.com/florida/southtampa/military-plane-lands-at-peter-o-knight-can-t-take-off-again",
                },
            ],
        },
        {
            "id": "evt-11004",
            "slug": "coliseum-fire-1967",
            "name": "Davis Islands Coliseum fire",
            "date_label": "26 January 1967",
            "years": "1967",
            "address": "90 Chesapeake Avenue",
            "point": [COLISEUM[0], COLISEUM[1]],
            "precision": "parcel_centroid",
            "description": "The Davis Islands Coliseum was destroyed by a night fire on 26 January 1967.",
            "landmark_slugs": ["davis-islands-coliseum"],
            "otp_ids": ["otp-07"],
            "sources": [
                {
                    "id": "src-9504",
                    "title": "The Davis Islands Coliseum & Davis Islands Tennis Club (Old Tampa Photos historical compilations)",
                    "url": "https://www.oldtampaphotos.com/davis-islands-coliseum",
                }
            ],
        },
    ]

    extra_places = [
        {
            "id": "otp-place-yacht-club-section",
            "slug": "proposed-yacht-club-section",
            "name": "Proposed Yacht Club Section",
            "aliases": ["David P. Davis Yacht Club Section"],
            "kind": "planned district",
            "category": "water",
            "status": "never_built",
            "years": "1920s plan, never built",
            "address": "Western side of Davis Islands, as advertised",
            "point": None,
            "description": "D. P. Davis advertised an exclusive Yacht Club Section. The district was never built. The later Davis Islands Yacht Club stands at the south tip of the island.",
            "otp_ids": ["otp-30"],
            "landmark_slugs": ["davis-island-yacht-club"],
            "sources": [
                {
                    "id": "src-11031",
                    "title": "Proposed Yacht Club Section of Davis Islands (Old Tampa Photos)",
                    "url": PAGE + "david-p-davis-yacht-club-section-davis-islands",
                }
            ],
        }
    ]

    for claim in claims:
        claim.setdefault("conflict_refs", [])

    OUT_CATALOG.mkdir(parents=True, exist_ok=True)
    OUT_DATASET.mkdir(parents=True, exist_ok=True)
    (OUT_CATALOG / "sources.json").write_text(json.dumps(sources, indent=2) + "\n")
    (OUT_CATALOG / "assets.json").write_text(json.dumps(assets, indent=2) + "\n")
    (OUT_CATALOG / "claims.json").write_text(json.dumps(claims, indent=2) + "\n")
    (OUT_CATALOG / "events.json").write_text(json.dumps(events, indent=2) + "\n")
    (OUT_CATALOG / "places.json").write_text(json.dumps(places, indent=2) + "\n")

    dataset = {
        "title": "Old Tampa Photos Davis Islands index, associated with places and events",
        "batch": "110xx",
        "generated_on": RETRIEVED,
        "index_url": INDEX_URL,
        "rights": RIGHTS,
        "entries": public_entries,
        "events": public_events,
        "extra_places": extra_places,
    }
    (OUT_DATASET / "index.json").write_text(json.dumps(dataset, indent=2) + "\n")
    print(f"wrote {len(public_entries)} entries, {len(public_events)} events")


if __name__ == "__main__":
    main()
