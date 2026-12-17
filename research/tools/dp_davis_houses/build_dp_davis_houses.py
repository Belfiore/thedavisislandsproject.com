#!/usr/bin/env python3
"""Build Research Batch 94xx: D.P. Davis Houses catalog and datasets.

Generates:
  - research/dp-davis-houses/catalog/{sources,buildings,people,organizations,events,claims,assets}.json
  - research/datasets/dp-davis-houses/dp-davis-houses.csv
  - research/datasets/dp-davis-houses/dp-davis-houses.geojson
  - research/datasets/dp-davis-houses/dp-davis-houses-media.csv
  - research/datasets/dp-davis-houses/dp-davis-program-timeline.csv
"""
import csv
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]  # research/
CAT_DIR = ROOT / "dp-davis-houses" / "catalog"
DS_DIR = ROOT / "datasets" / "dp-davis-houses"
CAT_DIR.mkdir(parents=True, exist_ok=True)
DS_DIR.mkdir(parents=True, exist_ok=True)

TODAY = "2026-12-17"
RECORDER = "Hattie the Historian (research bot)"

parcels = list(csv.DictReader(open(ROOT / "datasets/parcels/hcpa-parcels-davis-islands-2026-12-15.csv", encoding="utf-8")))
by_folio = {p["folio"]: p for p in parcels}

commons_data = json.load(open("/tmp/dp-davis-research/commons_meta.json", encoding="utf-8"))
commons_files = commons_data["files"]
commons_meta = commons_data["meta"]

NRHP_HOUSES_META = [
    ("src-9401", "89000973", "House at 116 West Davis Boulevard", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9402", "tier1_documented_davis"),
    ("src-9402", "89001964", "House at 36 Aegean Avenue", "1989-10-04", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9403", "tier1_documented_davis"),
    ("src-9403", "89000965", "House at 301 Caspian Street", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9404", "tier1_documented_davis"),
    ("src-9404", "89000972", "House at 100 West Davis Boulevard", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9405", "tier1_documented_davis"),
    ("src-9405", "89002161", "House at 131 West Davis Boulevard", "1989-11-13", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9406", "tier1_documented_davis"),
    ("src-9406", "89000966", "House at 36 Columbia Drive", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9407", "tier2_davis_era_nrhp"),
    ("src-9407", "89000955", "House at 53 Aegean Avenue", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9408", "tier2_davis_era_nrhp"),
    ("src-9408", "89000956", "House at 59 Aegean Avenue", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9409", "tier2_davis_era_nrhp"),
    ("src-9409", "89000964", "House at 190 Bosporous Avenue", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9410", "tier2_davis_era_nrhp"),
    ("src-9410", "89000960", "House at 202 Blanca Avenue", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9411", "tier2_davis_era_nrhp"),
    ("src-9411", "89000954", "House at 97 Adriatic Avenue", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9412", "tier2_davis_era_nrhp"),
    ("src-9412", "89000959", "House at 132 Baltic Circle", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9413", "tier2_davis_era_nrhp"),
    ("src-9413", "89000961", "House at 220 Blanca Avenue", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9414", "tier2_davis_era_nrhp"),
    ("src-9414", "89000953", "House at 84 Adalia Avenue", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9415", "tier2_davis_era_nrhp"),
    ("src-9415", "89000957", "House at 124 Baltic Circle", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9416", "tier2_davis_era_nrhp"),
    ("src-9416", "89000958", "House at 125 Baltic Circle", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9417", "tier2_davis_era_nrhp"),
    ("src-9417", "89000967", "House at 200 Corsica Avenue", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9418", "tier2_davis_era_nrhp"),
    ("src-9418", "89000962", "House at 418 Blanca Avenue", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9419", "tier2_davis_era_nrhp"),
    ("src-9419", "89000963", "House at 161 Bosporous Avenue", "1989-06-16", "Shiver, W. Carl (Bureau of Historic Preservation)", "bld-9420", "tier2_davis_era_nrhp"),
]

sources = []
for src_id, nris, title, dpub, author, _, _ in NRHP_HOUSES_META:
    sources.append({
        "id": src_id,
        "title": f"{title} (National Register of Historic Places Registration Form)",
        "creator": author,
        "publisher": "National Park Service, National Register of Historic Places",
        "date_published": dpub,
        "source_type": "government report",
        "kind": "secondary",
        "tier": "B",
        "url": f"https://npgallery.nps.gov/NRHP/GetAsset/NRHP/{nris}_text",
        "repository": "NPGallery",
        "identifier": f"NRIS {nris}",
        "access_status": "examined",
        "rights": "Public domain (U.S. federal government work).",
        "retrieved_on": TODAY,
        "examined_scope": "Full registration form PDF extracted and read (Sections 7, 8, and 9, including building permit citations, costs, architects, contractors, and first owners).",
        "reliability_notes": "Official federal nomination compiled from City of Tampa Building Permit Ledgers (1925-1932), Hillsborough County Deed Books, Polk's Tampa City Directory, and Sanborn Fire Insurance Maps."
    })

sources.extend([
    {
        "id": "src-9420",
        "title": "Historic Davis Islands house deemed eligible for local landmark; commission finds economic hardship and clears demolition permit (116 West Davis Boulevard)",
        "creator": "Citizen Portal (meeting summary of City of Tampa Historic Preservation Commission, July 15, 2025)",
        "publisher": "Citizen Portal",
        "date_published": "2025-07-16",
        "source_type": "public meeting report",
        "kind": "secondary",
        "tier": "B",
        "url": "https://citizenportal.ai/articles/6170765/florida/hillsborough-county/tampa/historic-davis-islands-house-deemed-eligible-for-local-landmark-commission-finds-economic-hardship-and-clears-demolition-permit",
        "repository": "Citizen Portal",
        "identifier": "6170765",
        "access_status": "examined",
        "rights": "In copyright. Cite and link only.",
        "retrieved_on": TODAY,
        "examined_scope": "Full article documenting the July 15, 2025 4-0 City of Tampa Historic Preservation Commission vote clearing demolition of 116 West Davis Boulevard on economic hardship after 2024 storm damage.",
        "reliability_notes": "Corroborated by City of Tampa full demolition permit BDE-25-0444493 issued 2025-08-15 (src-1213) and HCPA 2026 vacant-lot status (src-0095)."
    },
    {
        "id": "src-9421",
        "title": "City of Tampa GIS BaseMaps BuildingFootprint and AddressPointsInfo FeatureServers (Davis Islands historic house verification extract)",
        "creator": "City of Tampa GIS",
        "publisher": "City of Tampa",
        "date_published": None,
        "source_type": "municipal GIS dataset",
        "kind": "dataset",
        "tier": "A",
        "url": "https://arcgis.tampagov.net/arcgis/rest/services/BaseMaps/BuildingFootprint/FeatureServer/0",
        "repository": "City of Tampa ArcGIS Online",
        "identifier": "BaseMaps/BuildingFootprint; BaseMaps/AddressPointsInfo",
        "access_status": "verified",
        "rights": "Public record.",
        "retrieved_on": TODAY,
        "examined_scope": "Queried address points and building footprints for edge-case NRHP and Davis residences (97 Adriatic Ave, 53 Aegean Ave, 32 Aegean Ave, 116 W Davis Blvd, 418 Blanca Ave, 125 Baltic Cir, 131 W Davis Blvd, 220 Blanca Ave).",
        "reliability_notes": "Resolves HCPA multi-building year-built overrides (125 Baltic Cir, 131 W Davis Blvd) and confidential-parcel redactions (97 Adriatic Ave)."
    },
    {
        "id": "src-9422",
        "title": "Burgert Brothers Photographic Collection (Davis Islands residential views, 1925-1952)",
        "creator": "Burgert Brothers",
        "publisher": "Tampa-Hillsborough County Public Library System",
        "date_published": None,
        "source_type": "photographic archive",
        "kind": "primary",
        "tier": "A",
        "url": "https://digitalcollections.hcplc.org/digital/collection/p15391coll1/",
        "repository": "Tampa-Hillsborough County Public Library System",
        "identifier": "p15391coll1 (items 2385, 4231, 4367, 5394, 7814, 7815, 10981, 12158, 12547)",
        "access_status": "verified",
        "rights": "Public domain candidate / library digital collection. Link and credit HCPLC; do not copy binaries into Git.",
        "retrieved_on": TODAY,
        "examined_scope": "9 Davis Islands residential archival photographs HTTP-verified (200 OK on catalog pages and IIIF v2 image endpoints).",
        "reliability_notes": "Primary photographic documentation of 116 W Davis Blvd, 418 Blanca Ave, Aegean Ave, Adriatic Ave, and Baltic Cir."
    },
    {
        "id": "src-9423",
        "title": "Wikimedia Commons photographs of National Register of Historic Places houses on Davis Islands (2007)",
        "creator": "Ebyabe; Wknight94; Zeng8r",
        "publisher": "Wikimedia Commons",
        "date_published": "2007",
        "source_type": "photographic collection",
        "kind": "primary",
        "tier": "B",
        "url": "https://commons.wikimedia.org/wiki/Category:National_Register_of_Historic_Places_in_Davis_Islands,_Tampa,_Florida",
        "repository": "Wikimedia Commons",
        "identifier": "19 CC BY 2.5 / CC BY-SA 3.0 photographs",
        "access_status": "verified",
        "rights": "CC BY 2.5 and CC BY-SA 3.0 (credit author and license; linked, not copied into Git).",
        "retrieved_on": TODAY,
        "examined_scope": "API-verified metadata, licenses, authors, and direct image URLs for all 19 NRHP-listed Davis Islands houses.",
        "reliability_notes": "Valuable visual baseline taken in 2007, including six houses demolished between 2015 and 2025."
    },
    {
        "id": "src-9424",
        "title": "City of Tampa Historic Preservation Designations Book (2024)",
        "creator": "City of Tampa Architectural Review and Historic Preservation",
        "publisher": "City of Tampa",
        "date_published": "2024",
        "source_type": "government registry",
        "kind": "primary",
        "tier": "A",
        "url": "https://apps.tampagov.net/DepartmentPDFs/162381/city-of-tampa-designations-book-final-2024/index.html",
        "repository": "City of Tampa",
        "identifier": "city-of-tampa-designations-book-final-2024",
        "access_status": "examined",
        "rights": "Public record.",
        "retrieved_on": TODAY,
        "examined_scope": "Davis Islands local landmark entries confirming three designated local landmarks (Roy Jenkins Pool, Palace of Florence, Palmerin Hotel) and no local historic district or single-family local landmarks.",
        "reliability_notes": "Explains why National Register-listed Davis Islands houses remain legally vulnerable to demolition."
    }
])

people = [
    {"id": "per-9401", "name": "William H. Schumacher", "living": False, "notes": "Tampa architect; partner in Schumacher & Winkler, which designed seven NRHP-listed Davis Islands Mediterranean Revival residences (1926-1928) (src-9409, src-9410)."},
    {"id": "per-9402", "name": "George Winkler", "living": False, "notes": "Tampa architect; partner in Schumacher & Winkler (src-9409, src-9412)."},
    {"id": "per-9403", "name": "Fred Mayes", "living": False, "notes": "Tampa building contractor; partnered with Schumacher & Winkler on six Davis Islands houses (1926-1928), four built on speculation (src-9415)."},
    {"id": "per-9404", "name": "Thomas J. Hanlon", "living": False, "notes": "Senior member of Stone & Webster; purchased unsold twin houses at 129 and 131 W Davis Blvd in Nov 1928 and hired Franklin O. Adams Jr. to combine them into 131 W Davis Blvd (src-9405)."},
    {"id": "per-9405", "name": "Augustus Van Eepoel, Jr.", "living": False, "notes": "Purchased D.P. Davis's former residence at 116 W Davis Blvd in 1930 and lived there with his family until 1947 (src-9401, src-9422)."},
    {"id": "per-9406", "name": "Herbert C. Draper", "living": False, "notes": "Tampa real estate broker for whom Martin L. Hampton's 'La Torreta' at 36 Columbia Dr was built in 1926; surrendered title to Davis Islands, Inc. after the boom collapsed (src-9406)."},
    {"id": "per-9407", "name": "Tracy Goble", "living": False, "notes": "President of Goble-LeFevre Realty Co.; built 59 Aegean Ave on speculation in Dec 1925-May 1926 (src-9408)."},
    {"id": "per-9408", "name": "Richard Smallwood", "living": False, "notes": "Architect/builder credited with 59 Aegean Ave (1925-1926) (src-9408)."},
    {"id": "per-9409", "name": "William C. Zickgraff", "living": False, "notes": "Lumber dealer from South Carolina; built his own residence at 202 Blanca Ave (1926) and the speculative house at 125 Baltic Cir (1928) (src-9410, src-9416)."},
    {"id": "per-9410", "name": "Cody Fowler", "living": False, "notes": "Prominent Tampa attorney (co-founder of Temple Terrace and First Federal Savings & Loan); lived at 125 Baltic Cir (1929-1941) and 84 Adalia Ave (1941-1969) (src-9414, src-9416)."},
    {"id": "per-9411", "name": "Harry G. Warner", "living": False, "notes": "Tampa attorney; built 84 Adalia Ave in 1928 ($29,000) and lived there until Dec 1941 (src-9414)."},
    {"id": "per-9412", "name": "John F. Weissinger", "living": False, "notes": "Local sawmill manager; built 220 Blanca Ave in 1927 ($18,650) and lived there until 1945 (src-9413)."},
    {"id": "per-9413", "name": "John T. Bize", "living": False, "notes": "Cashier at Citizens Bank and Trust Co. and son of Dr. Louis Bize (per-0003); built 418 Blanca Ave in 1928 ($9,500) before the bank failed in July 1929 (src-9418)."},
    {"id": "per-9414", "name": "Robert Glenn", "living": False, "notes": "Downtown Tampa clothing merchant; built 97 Adriatic Ave in 1927 ($15,000) and lived there until 1934 (src-9411)."},
    {"id": "per-9415", "name": "G. Wollenweber", "living": False, "notes": "Architect of the rustic Spanish Colonial Revival house at 97 Adriatic Ave (1927) (src-9411)."},
    {"id": "per-9416", "name": "G. T. Cohan", "living": False, "notes": "Contractor for 97 Adriatic Ave (1927) (src-9411)."},
    {"id": "per-9417", "name": "Frank Winn", "living": False, "notes": "Tampa architect; designed 161 Bosphorous Ave (1931) and three other Davis Islands houses plus Bayshore Blvd homes and Hillsborough County schools (src-9419)."},
    {"id": "per-9418", "name": "E. M. Scott", "living": False, "notes": "Tampa building contractor; built 84 Adalia Ave (1928) and 161 Bosphorous Ave (1931) (src-9414, src-9419)."},
    {"id": "per-9419", "name": "Gustavus Hanson", "living": False, "notes": "Tampa building contractor; built 418 Blanca Ave (1928) to Franklin O. Adams Jr.'s design (src-9418)."},
    {"id": "per-9420", "name": "Mamie McManus", "living": False, "notes": "Commissioned 161 Bosphorous Ave (1931) from architect Frank Winn and lived there until the early 1940s (src-9419)."},
]

organizations = [
    {"id": "org-9401", "name": "Schumacher & Winkler", "org_type": "architectural firm", "notes": "Tampa architectural partnership of William H. Schumacher and George Winkler; designed seven NRHP-listed Mediterranean Revival houses on Davis Islands (1926-1928) (src-9409, src-9410)."},
    {"id": "org-9402", "name": "Ballinger Engineering Company", "org_type": "construction company", "notes": "Contractor/builder for 53 Aegean Ave (1925) and 98/100 W Davis Blvd (1925 and 1927 combination) (src-9404, src-9407)."},
    {"id": "org-9403", "name": "Logan Brothers Construction Company", "org_type": "construction company", "notes": "Contractor for the Martin L. Hampton model/executive residence at 36 Aegean Ave (1925) (src-9402)."},
    {"id": "org-9404", "name": "Wishart Construction Company", "org_type": "construction company", "notes": "Contractor for the original twin houses at 129 and 131 W Davis Blvd (Sept 1925) (src-9405)."},
    {"id": "org-9405", "name": "Frost Construction Company", "org_type": "construction company", "notes": "Contractor that combined 129 and 131 W Davis Blvd into a single residence for Thomas J. Hanlon (1928-1929) (src-9405)."},
    {"id": "org-9406", "name": "Tampa Investment Company", "org_type": "real estate firm", "notes": "Built Martin L. Hampton's 'La Torreta' at 36 Columbia Dr in 1926 for Herbert C. Draper (src-9406)."},
    {"id": "org-9407", "name": "Goble-LeFevre Realty Company", "org_type": "real estate firm", "notes": "Real estate firm headed by Tracy Goble; built 59 Aegean Ave on speculation (1925-1926) (src-9408)."},
    {"id": "org-9408", "name": "Historic Tampa/Hillsborough County Preservation Board", "org_type": "government agency", "notes": "Conducted the 1979 and 1985-1986 Davis Islands historic resource surveys (identifying 129 surviving 1926-1932 buildings) that led to the 1989 NRHP MPS (src-0011)."},
    {"id": "org-9409", "name": "City of Tampa Historic Preservation Commission", "org_type": "government agency", "notes": "Municipal preservation board; ruled 116 W Davis Blvd eligible for local landmark status on July 15, 2025 but cleared demolition 4-0 on economic hardship after 2024 storm damage (src-9420)."},
]

CORE_HOUSES = [
    {
        "building_id": "bld-9401", "nris_id": "", "evidence_tier": "tier1_documented_davis",
        "name": "D. P. Davis First Islands Residence, 32 Aegean Avenue",
        "address_current": "32 Aegean Ave", "address_historic": "32 Aegean Avenue",
        "folio": "1948140000", "section_ref": "plc-0009",
        "year_built": 1925, "year_built_basis": "NRHP 89000973 (occupied by D.P. Davis by Aug 1925); Tampa historical accounts",
        "architect": "Unknown (possibly Martin L. Hampton; unverified)", "builder": "D. P. Davis Properties, Inc. (presumed; occupied by D. P. Davis)",
        "style": "Mediterranean Revival", "original_cost_usd": "", "original_cost_source": "Not stated in examined primary sources",
        "first_owner": "David Paul Davis (and his two sons; lived here until May 1926)",
        "status_today": "demolished", "demolition_date": "2024-11-21", "demolition_permit": "BDE-25-0443915",
        "status_basis": "City of Tampa full_explicit demolition permit BDE-25-0443915 (2024-11-21, post-Helene storm wording); HCPA 2026 vacant residential lot (0 sqft); City of Tampa GIS BuildingFootprint shows 0 structures",
        "local_landmark": "no", "nrhp_listed": "no", "src_id": "src-9401",
        "wiki_title": "",
        "summary": "D.P. Davis's first residence on Davis Islands, across from the Administration Building. Davis lived here by August 1925 before moving to 116 West Davis Boulevard by May 1926. Demolished after Hurricane Helene under permit BDE-25-0443915 (Nov 21, 2024)."
    },
    {
        "building_id": "bld-9402", "nris_id": "89000973", "evidence_tier": "tier1_documented_davis",
        "name": "D. P. Davis Residence, 116 West Davis Boulevard",
        "address_current": "116 W Davis Blvd", "address_historic": "116 West Davis Boulevard",
        "folio": "1951440000", "section_ref": "plc-0010",
        "year_built": 1925, "year_built_basis": "City of Tampa Building Permit #26986 issued Aug 1925 to D.P. Davis; complete Apr 1926 Sanborn; ready May 23, 1926 (NRIS 89000973)",
        "architect": "Franklin O. Adams, Jr.", "builder": "D. P. Davis (permittee)",
        "style": "Mediterranean Revival", "original_cost_usd": "40000", "original_cost_source": "City of Tampa Building Permit #26986 via NRIS 89000973",
        "first_owner": "David Paul Davis (May-Aug 1926); Howard G. Philbrook, president of Davis Islands, Inc. (1926-1930); Augustus Van Eepoel, Jr. (1930-1947)",
        "status_today": "demolished", "demolition_date": "2025-08-15", "demolition_permit": "BDE-25-0444493",
        "status_basis": "City of Tampa HPC voted 4-0 on 2025-07-15 to allow demolition on economic hardship after 2024 storm damage; full demolition permit BDE-25-0444493 issued 2025-08-15; HCPA 2026 vacant residential lot (0 sqft)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03; demolished 2025)", "src_id": "src-9401",
        "wiki_title": "House at 116 West Davis Boulevard",
        "summary": "D.P. Davis's own $40,000 personal villa on Lots 22-23, Block 17 (Bay Circle Section), designed by Franklin O. Adams, Jr. Occupied by Davis in summer 1926 and then by Davis Islands, Inc. president Howard Philbrook. Cleared for demolition on economic hardship July 15, 2025 and demolished under permit BDE-25-0444493 (Aug 15, 2025)."
    },
    {
        "building_id": "bld-9403", "nris_id": "89001964", "evidence_tier": "tier1_documented_davis",
        "name": "Lauriston G. Moore Model Residence, 36 Aegean Avenue",
        "address_current": "36 Aegean Ave", "address_historic": "36 Aegean Avenue",
        "folio": "1948130000", "section_ref": "plc-0009",
        "year_built": 1925, "year_built_basis": "City of Tampa Building Permit #24199 (1925); photographed June 9, 1925 for Tampa Tribune; 1925 Sanborn map (NRIS 89001964)",
        "architect": "Martin L. Hampton", "builder": "Logan Brothers Construction Co.",
        "style": "Mediterranean Revival (Plateresque entrance)", "original_cost_usd": "15000", "original_cost_source": "City of Tampa Building Permit #24199 via NRIS 89001964",
        "first_owner": "Lauriston G. Moore (officer of D.P. Davis Properties, Inc., later VP of Davis Islands, Inc.; lived here 1925-1944)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "HCPA 2026 standing single-family home (year_built_act=1925, 3,351 heated sqft; 2011 partial permit only)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-11-13)", "src_id": "src-9402",
        "wiki_title": "House at 36 Aegean Avenue",
        "summary": "Documented D.P. Davis Properties 'model home' and executive residence on Aegean Avenue, designed by chief architect Martin L. Hampton and built by Logan Brothers for company officer Lauriston G. Moore for $15,000. Photographed June 9, 1925; still standing today."
    },
    {
        "building_id": "bld-9404", "nris_id": "89000965", "evidence_tier": "tier1_documented_davis",
        "name": "Arthur Y. Milam Residence, 301 Caspian Street",
        "address_current": "301 Caspian St", "address_historic": "301 Caspian Street",
        "folio": "1952920000", "section_ref": "plc-0010",
        "year_built": 1925, "year_built_basis": "Built 1925, completed July 1926 per City of Tampa Building Permit Ledger (NRIS 89000965)",
        "architect": "Franklin O. Adams, Jr.", "builder": "Unknown (commissioned by A. Y. Milam, VP of D. P. Davis Properties)",
        "style": "Mediterranean Revival (Italian Renaissance / Palladian villa)", "original_cost_usd": "40000", "original_cost_source": "City of Tampa Building Permit Ledger via NRIS 89000965",
        "first_owner": "Arthur Y. Milam (VP of D.P. Davis Properties, Inc., 1926-1928); Henry C. Holmes (1928-1965)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "HCPA 2026 standing single-family home (year_built_act=1925, 8,358 heated sqft)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9403",
        "wiki_title": "House at 301 Caspian Street",
        "summary": "Built in 1925-1926 for $40,000 by Franklin O. Adams, Jr. for Arthur Y. Milam, vice president of D.P. Davis Properties, reflecting Davis's policy that company executives live on the islands. Still standing today."
    },
    {
        "building_id": "bld-9405", "nris_id": "89000972", "evidence_tier": "tier1_documented_davis",
        "name": "Davis Islands Inc. Combined Twin House, 100 West Davis Boulevard",
        "address_current": "100 W Davis Blvd", "address_historic": "98 and 100 West Davis Boulevard",
        "folio": "1949950000", "section_ref": "plc-0010",
        "year_built": 1925, "year_built_basis": "Permits Sept 1925 for 98 & 100 W Davis Blvd ($8,000 each); combined 1927 ($3,000) by Davis Islands, Inc. (NRIS 89000972)",
        "architect": "Franklin O. Adams, Jr.", "builder": "Ballinger Engineering Co. (commissioned by Davis Islands, Inc. for 1927 merger)",
        "style": "Mediterranean Revival", "original_cost_usd": "19000", "original_cost_source": "$8,000 x 2 (Sept 1925) + $3,000 combination (1927) via NRIS 89000972",
        "first_owner": "Davis Islands, Inc. (Stone & Webster successor, sold 1928); Samuel & Estelle Zbar (1933-1986)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "HCPA 2026 standing single-family home (year_built_act=1925, 4,358 heated sqft)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9404",
        "wiki_title": "House at 100 West Davis Boulevard",
        "summary": "Originally two $8,000 speculative houses (98 and 100 W Davis Blvd) permitted Sept 1925 by Franklin O. Adams Jr. and Ballinger Engineering. After the 1926 bust, successor Davis Islands, Inc. commissioned Adams to merge them into one home in 1927 ($3,000). Voted Tampa Tribune 'House of the Year' in 1935; still standing."
    },
    {
        "building_id": "bld-9406", "nris_id": "89002161", "evidence_tier": "tier1_documented_davis",
        "name": "Hanlon / Stone & Webster Combined Twin House, 131 West Davis Boulevard",
        "address_current": "131 W Davis Blvd", "address_historic": "129 and 131 West Davis Boulevard",
        "folio": "1951160000", "section_ref": "plc-0010",
        "year_built": 1925, "year_built_basis": "Permits Sept 1925 for 129 & 131 W Davis Blvd ($8,000 each); combined Nov 1928-May 1929 (NRIS 89002161)",
        "architect": "Franklin O. Adams, Jr.", "builder": "Wishart Construction Co. (1925); Frost Construction Co. (1928-1929)",
        "style": "Mediterranean Revival", "original_cost_usd": "16000", "original_cost_source": "$8,000 x 2 original permits (Sept 1925) via NRIS 89002161 (1928-1929 merger cost not stated)",
        "first_owner": "Stone & Webster / Davis Islands, Inc. (unsold 1926-1928); Thomas J. Hanlon, Stone & Webster executive (1928-1931); Dr. Revel Ely (1931); Ralph Polk (1946-1965)",
        "status_today": "standing_altered", "demolition_date": "", "demolition_permit": "",
        "status_basis": "City of Tampa GIS BuildingFootprint confirms 1928 main house (7,578 heated sqft); HCPA parcel shows year_built_act=1990 (major renovation) and 2010 partial permits",
        "local_landmark": "no", "nrhp_listed": "yes (1989-11-13)", "src_id": "src-9405",
        "wiki_title": "House at 131 West Davis Boulevard",
        "summary": "Originally two $8,000 houses (129 and 131 W Davis Blvd) permitted Sept 1925 by Franklin O. Adams and Wishart Construction. Taken over unsold by Stone & Webster, bought Nov 1928 by Stone & Webster executive Thomas J. Hanlon, and merged by Adams and Frost Construction by May 1929. Standing with later alterations."
    },
    {
        "building_id": "bld-9407", "nris_id": "89000966", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "La Torreta (Herbert C. Draper House), 36 Columbia Drive",
        "address_current": "36 Columbia Dr", "address_historic": "36 Columbia Drive",
        "folio": "1947520000", "section_ref": "plc-0009",
        "year_built": 1926, "year_built_basis": "Built 1926 per NRIS 89000966 (HCPA lists year_built_act=1925)",
        "architect": "Martin L. Hampton", "builder": "Tampa Investment Company",
        "style": "Mediterranean Revival (Venetian Gothic / Renaissance tower)", "original_cost_usd": "20000", "original_cost_source": "NRIS 89000966",
        "first_owner": "Herbert C. Draper (broker; surrendered title to Davis Islands, Inc. in late 1920s); Robert Washington (1930)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "HCPA 2026 standing single-family home (year_built_act=1925, 3,392 heated sqft)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9406",
        "wiki_title": "House at 36 Columbia Drive",
        "summary": "Called 'La Torreta' in 1926 newspapers, designed by Davis's supervising architect Martin L. Hampton and built for $20,000 by Tampa Investment Co. for broker Herbert C. Draper. Surrendered to Davis Islands, Inc. after the bust and resold in 1930. Still standing."
    },
    {
        "building_id": "bld-9408", "nris_id": "89000955", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "House at 53 Aegean Avenue",
        "address_current": "53 Aegean Ave (merged into 55 Aegean Ave)", "address_historic": "53 Aegean Avenue (Lot 4, Block 4)",
        "folio": "1947910100", "section_ref": "plc-0009",
        "year_built": 1925, "year_built_basis": "Initiated June 1925; announced complete July 4, 1926 in Tampa Tribune (NRIS 89000955)",
        "architect": "Ballinger Engineering Co.", "builder": "Ballinger Engineering Co.",
        "style": "Mediterranean Revival (Spanish Colonial Revival cottage)", "original_cost_usd": "7000", "original_cost_source": "NRIS 89000955",
        "first_owner": "Built on speculation; remained unsold until 1929",
        "status_today": "demolished_unconfirmed_date", "demolition_date": "1997", "demolition_permit": "",
        "status_basis": "City of Tampa GIS shows Lot 4 merged into 55 Aegean Ave (folio 1947910100) with standing structures built 1997; conflicts with active NRIS listing and 2007 Commons photo (cfl-9401)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03; see cfl-9401)", "src_id": "src-9407",
        "wiki_title": "House at 53 Aegean Avenue",
        "summary": "Small $7,000 Spanish Colonial Revival vacation cottage initiated June 1925 by Ballinger Engineering Co., one of the 55 first-year Davis Islands houses. Lot 4 was later merged into 55 Aegean Ave with 1997 construction (see open conflict cfl-9401)."
    },
    {
        "building_id": "bld-9409", "nris_id": "89000956", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "House at 59 Aegean Avenue",
        "address_current": "59 Aegean Ave", "address_historic": "59 Aegean Avenue",
        "folio": "1947900000", "section_ref": "plc-0009",
        "year_built": 1926, "year_built_basis": "Permit Dec 29, 1925; ready for occupancy May 1926 (NRIS 89000956; HCPA lists 1925)",
        "architect": "Richard Smallwood", "builder": "Tracy Goble (Goble-LeFevre Realty Co.)",
        "style": "Mediterranean Revival (rustic Spanish cottage)", "original_cost_usd": "8000", "original_cost_source": "City of Tampa Building Permit (Dec 29, 1925) via NRIS 89000956",
        "first_owner": "Tracy Goble (speculative builder); James H. & Maud Harmon (1927-1958)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "HCPA 2026 standing single-family home (year_built_act=1925, 2,588 heated sqft)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9408",
        "wiki_title": "House at 59 Aegean Avenue",
        "summary": "One of the 55 first-year Mediterranean Revival houses on Davis Islands, built on speculation for $8,000 by realtor Tracy Goble (permit Dec 29, 1925, ready May 1926). Still standing today."
    },
    {
        "building_id": "bld-9410", "nris_id": "89000964", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "House at 190 Bosphorous Avenue",
        "address_current": "190 Bosphorous Ave", "address_historic": "190 Bosporous Avenue",
        "folio": "1951320000", "section_ref": "plc-0010",
        "year_built": 1926, "year_built_basis": "Permit May 3, 1926; completed 1926 (NRIS 89000964; HCPA lists 1927)",
        "architect": "Schumacher & Winkler", "builder": "Fred Mayes",
        "style": "Mediterranean Revival (Medieval farmhouse)", "original_cost_usd": "9800", "original_cost_source": "City of Tampa Building Permit (May 3, 1926) via NRIS 89000964",
        "first_owner": "Speculative build; Robert L. & Blanche Washington (1927-1935); David E. Smiley, Tampa Daily Times editor (1935-1940)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "HCPA 2026 standing single-family home (year_built_act=1927, 5,157 heated sqft)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9409",
        "wiki_title": "House at 190 Bosporous Avenue",
        "summary": "Built in 1926 for $9,800 by Schumacher & Winkler and contractor Fred Mayes while D.P. Davis was still active on the islands. Later home of Tampa Daily Times editor David E. Smiley. Still standing."
    },
    {
        "building_id": "bld-9411", "nris_id": "89000960", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "William C. Zickgraff House, 202 Blanca Avenue",
        "address_current": "202 Blanca Ave", "address_historic": "202 Blanca Avenue (Lot 155, Block 6)",
        "folio": "1949360000", "section_ref": "plc-0009",
        "year_built": 1926, "year_built_basis": "Permit June 1926; completed Nov 1926 per Tampa Tribune (NRIS 89000960)",
        "architect": "Schumacher & Winkler (W. H. Schumacher)", "builder": "Unknown (for William C. Zickgraff)",
        "style": "Mediterranean Revival", "original_cost_usd": "40000", "original_cost_source": "Tampa Tribune Nov 1926 ($40,000) vs Mar 25, 1926 ($50,000) via NRIS 89000960 (cfl-9403)",
        "first_owner": "William C. Zickgraff (South Carolina lumber dealer, 1926-c.1930)",
        "status_today": "demolished", "demolition_date": "2021-12-30", "demolition_permit": "BDE-21-0441076",
        "status_basis": "City of Tampa full demolition permit BDE-21-0441076 (2021-12-30); replaced by 10,283 sqft residence (HCPA year_built_act=2025)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03; demolished 2021)", "src_id": "src-9410",
        "wiki_title": "House at 202 Blanca Avenue",
        "summary": "Grand 1926 Mediterranean Revival house designed by W.H. Schumacher for lumber dealer William C. Zickgraff ($40,000-$50,000, cfl-9403). Demolished under permit BDE-21-0441076 (Dec 30, 2021) and replaced in 2025."
    },
    {
        "building_id": "bld-9412", "nris_id": "89000954", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "Robert Glenn House, 97 Adriatic Avenue",
        "address_current": "97 Adriatic Ave", "address_historic": "97 Adriatic Avenue (Lot 2, Block 5)",
        "folio": "1948000000", "section_ref": "plc-0009",
        "year_built": 1927, "year_built_basis": "Permit #39934 issued March 1927; nearly complete June 1927 Burgert photo #695 (NRIS 89000954)",
        "architect": "G. Wollenweber", "builder": "G. T. Cohan",
        "style": "Mediterranean Revival (rustic Spanish Colonial Revival)", "original_cost_usd": "15000", "original_cost_source": "City of Tampa Building Permit #39934 via NRIS 89000954",
        "first_owner": "Robert Glenn (downtown Tampa clothing merchant, 1927-1934); Samuel Thatcher (1934)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "City of Tampa GIS AddressPointsInfo & BuildingFootprint confirm standing 1927 house (folio 1948000000; HCPA public site address redacted under Florida confidentiality)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9411",
        "wiki_title": "House at 97 Adriatic Avenue",
        "summary": "Rustic Spanish Colonial Revival house built in 1927 for $15,000 by architect G. Wollenweber and contractor G.T. Cohan for merchant Robert Glenn. Documented in Burgert Brothers Negative #695 (June 1927). Still standing today."
    },
    {
        "building_id": "bld-9413", "nris_id": "89000959", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "House at 132 Baltic Circle",
        "address_current": "132 Baltic Cir", "address_historic": "132 Baltic Circle (Lot 90, Block 6)",
        "folio": "1948920000", "section_ref": "plc-0009",
        "year_built": 1927, "year_built_basis": "Building permit issued June 16, 1927; shown on 1929 Sanborn (NRIS 89000959)",
        "architect": "Schumacher & Winkler", "builder": "Fred Mayes",
        "style": "Mediterranean Revival ('Gothic' Spanish farmhouse)", "original_cost_usd": "9800", "original_cost_source": "City of Tampa Building Permit (June 16, 1927) via NRIS 89000959",
        "first_owner": "Speculative build; Dr. Lester Efird (1931-1943)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "HCPA 2026 standing single-family home (year_built_act=1927, 6,733 heated sqft)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9412",
        "wiki_title": "House at 132 Baltic Circle",
        "summary": "Speculative $9,800 'Gothic' Spanish farmhouse permitted June 16, 1927 by Schumacher & Winkler and contractor Fred Mayes; unsold until 1931. Still standing today."
    },
    {
        "building_id": "bld-9414", "nris_id": "89000961", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "John F. Weissinger House, 220 Blanca Avenue",
        "address_current": "220 Blanca Ave", "address_historic": "220 Blanca Avenue",
        "folio": "1949410000", "section_ref": "plc-0009",
        "year_built": 1927, "year_built_basis": "Built 1927 per City of Tampa Building Permit Ledger (NRIS 89000961)",
        "architect": "Schumacher & Winkler", "builder": "Unknown (for John F. Weissinger)",
        "style": "Mediterranean Revival", "original_cost_usd": "18650", "original_cost_source": "City of Tampa Building Permit Ledger via NRIS 89000961",
        "first_owner": "John F. Weissinger (sawmill manager, 1927-1945); James A. Turner family (from 1945)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "HCPA 2026 (year_built_act=1927, 3,879 sqft) and City of Tampa BuildingFootprint (YEAR_BUILT=1927, HISTORIC_BLDG=1) confirm standing house despite 2007 permit 001 (see cfl-9402)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9413",
        "wiki_title": "House at 220 Blanca Avenue",
        "summary": "Built in 1927 for $18,650 by Schumacher & Winkler for sawmill manager John F. Weissinger. Confirmed standing in HCPA 2026 and City of Tampa BuildingFootprint (see open conflict cfl-9402 regarding a 2007 demolition permit)."
    },
    {
        "building_id": "bld-9415", "nris_id": "89000953", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "Harry G. Warner / Cody Fowler House, 84 Adalia Avenue",
        "address_current": "84 Adalia Ave", "address_historic": "84 Adalia Avenue (Block 6, waterfront)",
        "folio": "1948630000", "section_ref": "plc-0009",
        "year_built": 1928, "year_built_basis": "Permit April 9, 1928; shown complete on 1929 Sanborn (NRIS 89000953)",
        "architect": "Schumacher & Winkler", "builder": "E. M. Scott",
        "style": "Mediterranean Revival", "original_cost_usd": "29000", "original_cost_source": "City of Tampa Building Permit (April 9, 1928) via NRIS 89000953",
        "first_owner": "Harry G. Warner (attorney, 1928-1941); Cody Fowler (attorney & civil rights activist, 1941-1969)",
        "status_today": "demolished", "demolition_date": "2015-09-02", "demolition_permit": "BDE-15-0437621",
        "status_basis": "City of Tampa full demolition permits 003 (2014-01-03) and BDE-15-0437621 (2015-09-02); replaced by 9,165 sqft house (HCPA year_built_act=2025)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03; demolished 2015)", "src_id": "src-9414",
        "wiki_title": "House at 84 Adalia Avenue",
        "summary": "Waterfront $29,000 Mediterranean Revival house permitted April 9, 1928 by Schumacher & Winkler and E.M. Scott for attorney Harry G. Warner, later home of Cody Fowler (1941-1969). Demolished under permit BDE-15-0437621 (Sept 2, 2015)."
    },
    {
        "building_id": "bld-9416", "nris_id": "89000957", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "Pelican House, 124 Baltic Circle",
        "address_current": "124 Baltic Cir", "address_historic": "124 Baltic Circle",
        "folio": "1948900000", "section_ref": "plc-0009",
        "year_built": 1928, "year_built_basis": "Completed 1928 per City of Tampa Building Permit Ledger (NRIS 89000957)",
        "architect": "Schumacher & Winkler", "builder": "Fred Mayes",
        "style": "Mediterranean Revival / Colonial Revival hybrid", "original_cost_usd": "9000", "original_cost_source": "NRIS 89000957 (stated as >$9,000; foreclosed 1930 and auctioned for $6,000)",
        "first_owner": "Speculative build (vacant 1928-1935, foreclosed 1930); William Taylor, Tampa Coca-Cola Bottling Co. cashier (1935-1949)",
        "status_today": "demolished", "demolition_date": "2017-03-01", "demolition_permit": "BDE-17-0438476",
        "status_basis": "City of Tampa full demolition permit BDE-17-0438476 (2017-03-01); replaced by 7,828 sqft house (HCPA year_built_act=2019)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03; demolished 2017)", "src_id": "src-9415",
        "wiki_title": "House at 124 Baltic Circle",
        "summary": "Known as the 'Pelican House,' built on speculation in 1928 (>$9,000) by Schumacher & Winkler and Fred Mayes; foreclosed in 1930 for $6,000 and vacant until 1935. Demolished under permit BDE-17-0438476 (Mar 1, 2017) and replaced in 2019."
    },
    {
        "building_id": "bld-9417", "nris_id": "89000958", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "Cody Fowler House, 125 Baltic Circle",
        "address_current": "125 Baltic Cir", "address_historic": "125 Baltic Circle",
        "folio": "1949800000", "section_ref": "plc-0009",
        "year_built": 1928, "year_built_basis": "Permits #35256 & #45606; built 1928 (NRIS 89000958)",
        "architect": "Schumacher & Winkler", "builder": "William C. Zickgraff (speculative developer)",
        "style": "Mediterranean Revival (Italian Renaissance)", "original_cost_usd": "10500", "original_cost_source": "City of Tampa Building Permits #35256 / #45606 via NRIS 89000958",
        "first_owner": "William C. Zickgraff (speculative builder); Cody Fowler (attorney, Sept 1929-1941); Frank & Stella Whealton (1941)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "City of Tampa GIS BuildingFootprint confirms main 1928 house (3,028 heated sqft, HISTORIC_BLDG=1); HCPA parcel year_built_act=1994 reflects a 320 sqft 1994 accessory structure",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9416",
        "wiki_title": "House at 125 Baltic Circle",
        "summary": "Italian Renaissance-inspired $10,500 speculative house built in 1928 by W.C. Zickgraff to Schumacher & Winkler's design, sold in 1929 to prominent attorney Cody Fowler. Still standing today."
    },
    {
        "building_id": "bld-9418", "nris_id": "89000967", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "House at 200 Corsica Street",
        "address_current": "200 Corsica St", "address_historic": "200 Corsica Avenue (Lots 16, 17, 20)",
        "folio": "1951950000", "section_ref": "plc-0010",
        "year_built": 1928, "year_built_basis": "Construction begun March 1928 (NRIS 89000967)",
        "architect": "Schumacher & Winkler", "builder": "Fred Mayes",
        "style": "Mediterranean Revival (Medieval Spanish farmhouse)", "original_cost_usd": "30000", "original_cost_source": "NRIS 89000967",
        "first_owner": "Speculative build (vacant 1928-1933); Fred Saussey (1933-1936); U.S. Phosphoric / Tennessee Corp. executive residence (1938-1964)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "HCPA 2026 standing single-family home (year_built_act=1928, 5,998 heated sqft)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9417",
        "wiki_title": "House at 200 Corsica Avenue",
        "summary": "Large $30,000 speculative 'medieval' Spanish farmhouse begun March 1928 by Schumacher & Winkler and Fred Mayes on three lots; vacant until 1933, later executive residence of Tennessee Corp. Still standing today."
    },
    {
        "building_id": "bld-9419", "nris_id": "89000962", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "John T. Bize House, 418 Blanca Avenue",
        "address_current": "418 Blanca Ave", "address_historic": "418 Blanca Avenue",
        "folio": "1953260000", "section_ref": "plc-0004",
        "year_built": 1928, "year_built_basis": "Built 1928 per City of Tampa Building Permit Ledger (NRIS 89000962)",
        "architect": "Franklin O. Adams, Jr.", "builder": "Gustavus Hanson",
        "style": "Mediterranean Revival (Spanish farmhouse)", "original_cost_usd": "9500", "original_cost_source": "NRIS 89000962",
        "first_owner": "John T. Bize (Citizens Bank & Trust cashier, 1928-1929; vacant 1929-1937); Frank Mandell (1937-1974)",
        "status_today": "demolished", "demolition_date": "2025-12-01", "demolition_permit": "BDE-25-0444126",
        "status_basis": "City of Tampa full demolition permit BDE-25-0444126 (2025-12-01, post-Helene storm wording); HCPA 2026 vacant residential lot (0 sqft)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03; demolished 2025)", "src_id": "src-9418",
        "wiki_title": "House at 418 Blanca Avenue",
        "summary": "Spanish farmhouse designed by Davis Islands supervising architect Franklin O. Adams Jr. and built in 1928 ($9,500) by Gustavus Hanson for John T. Bize. Demolished after 2024 storm damage under permit BDE-25-0444126 (Dec 1, 2025)."
    },
    {
        "building_id": "bld-9420", "nris_id": "89000963", "evidence_tier": "tier2_davis_era_nrhp",
        "name": "Mamie McManus House, 161 Bosphorous Avenue",
        "address_current": "161 Bosphorous Ave", "address_historic": "161 Bosporous Avenue",
        "folio": "1950850000", "section_ref": "plc-0010",
        "year_built": 1931, "year_built_basis": "Built 1931 per City of Tampa Building Permit Ledger (NRIS 89000963)",
        "architect": "Frank Winn", "builder": "E. M. Scott",
        "style": "Mediterranean Revival (Mission Revival)", "original_cost_usd": "25000", "original_cost_source": "City of Tampa Building Permit Ledger via NRIS 89000963 (NRHP notes scope may have been reduced)",
        "first_owner": "Mrs. Mamie McManus (1931-early 1940s)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": "HCPA 2026 standing single-family home (year_built_act=1931, 3,528 heated sqft)",
        "local_landmark": "no", "nrhp_listed": "yes (1989-08-03)", "src_id": "src-9419",
        "wiki_title": "House at 161 Bosporous Avenue",
        "summary": "Mission Revival residence designed in 1931 by Tampa architect Frank Winn and built by E.M. Scott for Mrs. Mamie McManus ($25,000 permit). Still standing today."
    },
]

core_folios = {h["folio"] for h in CORE_HOUSES}

tier3_parcels = sorted(
    [p for p in parcels if p["dor_code"] == "0100" and p["year_built_act"] in ("1924", "1925", "1926") and p["folio"] not in core_folios],
    key=lambda x: (int(x["year_built_act"]), x["site_addr"])
)

ALL_HOUSES = list(CORE_HOUSES)
for idx, p in enumerate(tier3_parcels, start=21):
    bid = f"bld-94{idx:02d}"
    addr = p["site_addr"]
    yb = int(p["year_built_act"])
    early_note = "Davis-era house (builder not yet verified). Included only because HCPA 2026 records this standing single-family house as built 1924-1926; it is NOT documented as a D. P. Davis house." + (" It stands on a street where D. P. Davis Properties promoted early model homes (src-9402), which is context only, not evidence of its builder." if any(st in addr.upper() for st in ("AEGEAN", "ADALIA", "ADRIATIC", "ALBEMARLE", "COLUMBIA")) else "")
    ALL_HOUSES.append({
        "building_id": bid, "nris_id": "", "evidence_tier": "tier3_davis_era_hcpa_unverified_builder",
        "name": f"Davis-era house (builder not yet verified), {addr}",
        "address_current": addr, "address_historic": addr,
        "folio": p["folio"], "section_ref": "plc-0004",
        "year_built": yb, "year_built_basis": f"HCPA 2026 year_built_act={yb} (src-0095); City of Tampa 1925-1926 building permit ledger not yet examined",
        "architect": "Unknown (permit ledger not yet examined)", "builder": "Unknown (permit ledger not yet examined)",
        "style": "Davis-era residential (style unverified on site)", "original_cost_usd": "", "original_cost_source": "Unknown (permit ledger not yet examined)",
        "first_owner": "Unknown (Polk directory / deed book lookup pending)",
        "status_today": "standing", "demolition_date": "", "demolition_permit": "",
        "status_basis": f"HCPA 2026 standing single-family home (year_built_act={yb}, {p['heated_area_sqft']} heated sqft, {p['stories']} stories)",
        "local_landmark": "no", "nrhp_listed": "no", "src_id": "src-0095",
        "wiki_title": "",
        "summary": f"{early_note} HCPA year_built_act={yb}, {p['heated_area_sqft']} heated sqft. Builder, architect, and original cost require City of Tampa 1925-1926 permit ledger verification (acquisition A9401)."
    })

# Find building_id for 103 Adriatic Ave for HCPLC photo ast-9405
bld_103_adriatic = next((h["building_id"] for h in ALL_HOUSES if h["address_current"].upper() == "103 ADRIATIC AVE"), "")

HCPLC_ITEMS = [
    ("ast-9401", "bld-9402", "116 W Davis Blvd", "1926", "c. 1926-1937", "Residence of D. P. Davis at 116 West Davis Boulevard on Davis Islands: Tampa, Fla.", "7814"),
    ("ast-9402", "bld-9402", "116 W Davis Blvd", "1937", "1937-1952", "Mediterranean Revival residence of August Van Eepoel, Jr., at 116 West Davis Boulevard: Tampa, Fla.", "5394"),
    ("ast-9403", "bld-9403", "Aegean Ave (incl. 32 & 36 Aegean)", "1928", "1928", "View of houses on Aegean Avenue looking north on Davis Islands: Tampa, Fla.", "4367"),
    ("ast-9404", "bld-9401", "Davis Blvd & Aegean Ave", "1925", "1925", "View of intersection fork of Davis Boulevard and Aegean Avenue, with ongoing construction at Davis Islands: Tampa, Fla.", "4231"),
    ("ast-9405", bld_103_adriatic, "103-117 Adriatic Ave", "1926", "c. 1926-1928", "Mediterranean Revival residences looking east on 103-117 Adriatic Avenue, Davis Islands: Tampa, Fla.", "2385"),
    ("ast-9406", "bld-9419", "418 Blanca Ave", "1930", "c. 1930s", "Landscaped home with tile roof and stucco exterior, hedged drive, 418 Blanca Street: Tampa, Fla.", "10981"),
    ("ast-9407", "", "142 Baltic Cir", "1928", "c. 1928-1935", "Home of John O. Brey at 142 Baltic Circle on Davis Islands: Tampa, Fla.", "7815"),
    ("ast-9408", "", "111 Baltic Cir", "1928", "c. 1928-1935", "Front view of a home at 111 Baltic Circle on Davis Islands: Tampa, Fla.", "12158"),
    ("ast-9409", "", "Blanca Ave corridor", "1928", "c. 1928-1935", "Homes near the convergence of Blanca Drive and Blanca Lane in Davis Islands: Tampa, Fla.", "12547"),
]

assets = []
media_rows = []
photo_counts = {}

for ast_id, bld_id, addr, yr, date_cat, title, hid in HCPLC_ITEMS:
    page_u = f"https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/{hid}/"
    img_u = f"https://digitalcollections.hcplc.org/iiif/2/p15391coll1:{hid}/full/1200,/0/default.jpg"
    assets.append({
        "id": ast_id,
        "asset_type": "photograph",
        "title": title,
        "date_as_cataloged": date_cat,
        "date_assessment": "Cataloged in HCPLC Burgert Brothers Photographic Collection; exact negative date to verify from item record.",
        "source_refs": ["src-9422"],
        "repository": "Tampa-Hillsborough County Public Library, Burgert Brothers Photographic Collection",
        "repository_identifier": f"p15391coll1/{hid}",
        "url": page_u,
        "place_refs": ["plc-0004"],
        "rights_status": "public_domain_candidate",
        "rights_statement": "Burgert Brothers Photographic Collection, Tampa-Hillsborough County Public Library System. Linked and credited; not copied into Git."
    })
    media_rows.append({
        "asset_id": ast_id, "building_id": bld_id, "address": addr, "year": yr,
        "date_as_cataloged": date_cat, "title": title, "creator": "Burgert Brothers",
        "repository": "Tampa-Hillsborough County Public Library System",
        "rights_status": "public_domain_candidate", "license_label": "HCPLC Burgert Brothers (credit & link)",
        "display_class": "credited_link", "page_url": page_u, "image_url": img_u, "http_status": "200"
    })
    if bld_id:
        photo_counts[bld_id] = photo_counts.get(bld_id, 0) + 1

ast_num = 10
for h in CORE_HOUSES:
    wt = h["wiki_title"]
    if not wt or wt not in commons_files:
        continue
    fname = commons_files[wt]
    cm = commons_meta.get(fname.replace("_", " ")) or commons_meta.get(fname, {})
    if not cm.get("image_url"):
        continue
    ast_id = f"ast-94{ast_num:02d}"
    ast_num += 1
    lic = cm.get("license", "CC BY-SA 3.0")
    artist = cm.get("artist", "Wikimedia Commons contributor")
    dt = cm.get("date", "2007")
    yr = dt[:4] if dt else "2007"
    title = f"{h['name']} ({yr} exterior photograph)"
    assets.append({
        "id": ast_id,
        "asset_type": "photograph",
        "title": title,
        "date_as_cataloged": dt,
        "date_assessment": "EXIF / Wikimedia Commons DateTimeOriginal.",
        "source_refs": ["src-9423"],
        "repository": "Wikimedia Commons",
        "repository_identifier": fname,
        "url": cm["page_url"],
        "place_refs": ["plc-0004"],
        "rights_status": "public_domain_candidate" if "Public" in lic else "in_copyright_until_2099-12-31",
        "rights_statement": f"Licensed under {lic} by {artist} via Wikimedia Commons. Linked with attribution; not copied into Git."
    })
    media_rows.append({
        "asset_id": ast_id, "building_id": h["building_id"], "address": h["address_current"], "year": yr,
        "date_as_cataloged": dt, "title": title, "creator": artist,
        "repository": "Wikimedia Commons",
        "rights_status": lic, "license_label": f"{lic} ({artist})",
        "display_class": "open", "page_url": cm["page_url"], "image_url": cm["thumb_url"] or cm["image_url"], "http_status": "200"
    })
    photo_counts[h["building_id"]] = photo_counts.get(h["building_id"], 0) + 1

buildings_out = []
for h in ALL_HOUSES:
    end_dt = None
    if h["status_today"] == "demolished" and h["demolition_date"]:
        end_dt = h["demolition_date"]
    elif h["status_today"] == "demolished_unconfirmed_date":
        end_dt = "1998"
    prec = "day" if (end_dt and len(end_dt) == 10) else "year"
    buildings_out.append({
        "id": h["building_id"],
        "name": h["name"],
        "structure_type": "single_family_house",
        "existence": {
            "start": str(h["year_built"]),
            "end": end_dt,
            "precision": prec
        },
        "place_refs": list(dict.fromkeys(["plc-0004", h["section_ref"]])),
        "notes": f"Tier: {h['evidence_tier']}. Address: {h['address_current']} (HCPA folio {h['folio']}). {h['summary']}"
    })

claims = []
clm_n = 1
def add_claim(subject, predicate, value, start, end, precision, ev_class, conf, src_refs, citation, notes=None, conflict_refs=None):
    global clm_n
    cid = f"clm-94{clm_n:02d}"
    clm_n += 1
    claims.append({
        "id": cid, "subject": subject, "predicate": predicate, "value": value,
        "start": start, "end": end, "precision": precision,
        "evidence_class": ev_class, "confidence": conf,
        "source_refs": src_refs, "citation": citation,
        "notes": notes, "conflict_refs": conflict_refs or [],
        "recorded_on": TODAY, "recorded_by": RECORDER
    })
    return cid

c_ham = add_claim("org-0001", "supervising_architect_hired", "Martin L. Hampton (per-0005) signed contract Nov 1924 to design initial Mediterranean Revival buildings; prepared designs for 20 Davis Islands structures (17 surviving in 1989)", "1924-11", None, "month", "corroborated_fact", "supported", ["src-0011"], "NRIS 64500118 Section E, pp. 9-10.")
c_ada = add_claim("org-0001", "local_supervising_architect", "Franklin O. Adams, Jr. (per-0006) represented Hampton in Tampa from Dec 1924 and personally designed 29 surviving 1925-1935 Davis Islands structures; D.P. Davis ultimately employed 19 architects", "1924-12", None, "month", "corroborated_fact", "supported", ["src-0011"], "NRIS 64500118 Section E, pp. 9-10.")
c_mod = add_claim("org-0001", "house_sales_strategy", "D.P. Davis Properties promoted early residences along Adalia and Aegean avenues as 'model homes' occupied by company officers (including Lauriston G. Moore at 36 Aegean Ave and A. Y. Milam at 301 Caspian St) to stimulate lot sales and construction", "1925", "1927", "range", "corroborated_fact", "supported", ["src-0011", "src-9402", "src-9403"], "NRIS 89001964 Sec. 8; NRIS 89000965 Sec. 8; NRIS 64500118 Sec. E p. 11.")
c_vol = add_claim("org-0001", "house_construction_volume_1925_1926", "64 building permits issued on Davis Islands by end of 1925; 14 permits issued in all of 1926; 60 houses ready for occupancy by end of 1926 (two individual NRHP forms cite 55 houses built in the first year)", "1925", "1927", "range", "corroborated_fact", "supported", ["src-0011", "src-9407", "src-9408"], "NRIS 64500118 Sec. E pp. 11, 13; NRIS 89000955 & 89000956 Sec. 8.", "See cfl-9404 for reconciliation of 55 vs 60 vs 64 figures.", ["cfl-9404"])
c_mat = add_claim("plc-0004", "construction_method_1925_1932", "Majority of 1925-1932 Davis Islands houses were built of hollow clay tile covered with smooth or textured stucco on poured concrete or brick foundations with barrel clay-tile roofs", "1925", "1933", "range", "corroborated_fact", "supported", ["src-0011"], "NRIS 64500118 Section F, pp. 1-2.")
c_sw = add_claim("org-0005", "post_bust_house_program", "After Stone & Webster took control in Aug 1926 and formed Davis Islands, Inc., the company held unsold speculative houses and commissioned Franklin O. Adams Jr. to combine twin $8,000 houses at 98-100 W Davis Blvd (1927) and sold twin houses at 129-131 W Davis Blvd to Stone & Webster executive Thomas J. Hanlon (1928-1929)", "1926-08", "1930", "range", "corroborated_fact", "supported", ["src-0011", "src-9404", "src-9405"], "NRIS 64500118 Sec. E p. 13; NRIS 89000972 Sec. 8; NRIS 89002161 Sec. 8.")
c_surv86 = add_claim("plc-0004", "boom_era_survival_1986_vs_2026", "The 1985-1986 Tampa Preservation Board survey identified 129 surviving 1926-1932 properties on Davis Islands; by Dec 2026 HCPA records show 86 parcels with year_built_act 1920-1931 (including 37 standing 1924-1926 single-family homes)", "1986", "2027", "range", "corroborated_fact", "supported", ["src-0011", "src-0095"], "NRIS 64500118 Section G p. 1; HCPA 2026 parcel extract.")
c_land = add_claim("plc-0004", "local_landmark_protection_status", "Davis Islands has no local historic district and no locally landmarked single-family houses; only three structures (Roy Jenkins Pool, Palace of Florence, Palmerin Hotel) hold City of Tampa local landmark protection", "2024", "2027", "range", "verified_primary_fact", "verified", ["src-9424"], "City of Tampa Historic Preservation Designations Book (2024).")

house_claim_ids = {}
for h in CORE_HOUSES:
    bid = h["building_id"]
    sid = h["src_id"]
    cost_txt = ("$" + format(int(h["original_cost_usd"]), ",")) if h["original_cost_usd"] else "undocumented cost"
    cfl1 = ["cfl-9403"] if bid == "bld-9411" else []
    c1 = add_claim(
        bid, "construction_and_provenance",
        f"Built {h['year_built']} ({cost_txt}); architect: {h['architect']}; builder: {h['builder']}; first owner/occupant: {h['first_owner']}",
        str(h["year_built"]), None, "year",
        "corroborated_fact", "supported", [sid],
        f"{h['year_built_basis']}. Original cost source: {h['original_cost_source']}.",
        conflict_refs=cfl1
    )
    cfl2 = []
    if bid == "bld-9408": cfl2 = ["cfl-9401"]
    elif bid == "bld-9414": cfl2 = ["cfl-9402"]
    srefs = ["src-0095", "src-9421"]
    if h["demolition_permit"]: srefs.append("src-1213")
    if bid == "bld-9402": srefs.append("src-9420")
    c2 = add_claim(
        bid, "present_status_2026",
        f"Status as of Dec 2026: {h['status_today']}" + (f" (demolished {h['demolition_date']}, permit {h['demolition_permit']})" if h["demolition_permit"] else ""),
        h["demolition_date"] or "2026-12", None, "day" if len(h["demolition_date"]) == 10 else "month",
        "verified_primary_fact" if not cfl2 else "interpretation",
        "verified" if not cfl2 else "inferred",
        srefs, h["status_basis"], conflict_refs=cfl2
    )
    house_claim_ids[bid] = [c1, c2]

TIMELINE = [
    ("evt-9401", "1924-11", None, "month", "D. P. Davis hires Miami architect Martin L. Hampton as supervising architect", ["src-0011"], [c_ham]),
    ("evt-9402", "1924-12", None, "month", "First building contracts awarded; Tampa architect Franklin O. Adams, Jr. appointed to represent Hampton", ["src-0011"], [c_ada]),
    ("evt-9403", "1925-06-09", None, "day", "Lauriston G. Moore model home at 36 Aegean Ave photographed nearly complete for Tampa Tribune", ["src-9402"], [c_mod, house_claim_ids["bld-9403"][0]]),
    ("evt-9404", "1925-08", None, "month", "Building permit #26986 issued to D. P. Davis for his $40,000 villa at 116 W Davis Blvd while he lives at 32 Aegean Ave", ["src-9401"], [house_claim_ids["bld-9401"][0], house_claim_ids["bld-9402"][0]]),
    ("evt-9405", "1925-09", None, "month", "Building permits issued for Franklin O. Adams twin $8,000 speculative houses at 98-100 and 129-131 W Davis Blvd", ["src-9404", "src-9405"], [house_claim_ids["bld-9405"][0], house_claim_ids["bld-9406"][0]]),
    ("evt-9406", "1925-12", None, "month", "64 building permits issued on Davis Islands by year-end 1925", ["src-0011"], [c_vol]),
    ("evt-9407", "1926-05-23", None, "day", "Tampa Tribune reports D. P. Davis's residence at 116 W Davis Blvd ready; Davis moves from 32 Aegean Ave", ["src-9401"], [house_claim_ids["bld-9402"][0]]),
    ("evt-9408", "1926-08", None, "month", "Stone & Webster assumes control of Davis Islands and forms Davis Islands, Inc.; D. P. Davis vacates 116 W Davis Blvd", ["src-0011", "src-9401"], [c_sw, house_claim_ids["bld-9402"][0]]),
    ("evt-9409", "1926-10-12", None, "day", "D. P. Davis lost overboard at sea; by year-end 1926, 60 houses are ready for occupancy on Davis Islands", ["src-0011"], [c_vol]),
    ("evt-9410", "1927", "1930", "range", "Davis Islands, Inc. and Stone & Webster executive Thomas J. Hanlon combine unsold twin houses at 100 and 131 W Davis Blvd", ["src-9404", "src-9405"], [c_sw]),
    ("evt-9411", "1989-08-03", None, "day", "Mediterranean Revival Style Buildings of Davis Islands MPS listed on National Register of Historic Places (19 houses total including Nov 1989 additions)", ["src-0011", "src-9401", "src-9402"], [c_surv86]),
    ("evt-9412", "2015-09-02", "2022", "range", "Pre-Helene demolition wave removes NRHP houses at 84 Adalia Ave (2015), 124 Baltic Cir (2017), and 202 Blanca Ave (2021)", ["src-1213", "src-9410", "src-9414", "src-9415"], [house_claim_ids["bld-9415"][1], house_claim_ids["bld-9416"][1], house_claim_ids["bld-9411"][1]]),
    ("evt-9413", "2024-11-21", None, "day", "D. P. Davis's first Islands home at 32 Aegean Ave permitted for full demolition (BDE-25-0443915) after Hurricane Helene", ["src-1213", "src-0095", "src-9421"], [house_claim_ids["bld-9401"][1]]),
    ("evt-9414", "2025-08-15", None, "day", "D. P. Davis's $40,000 villa at 116 W Davis Blvd permitted for full demolition (BDE-25-0444493) after July 15, 2025 HPC economic-hardship vote", ["src-9420", "src-1213", "src-0095"], [house_claim_ids["bld-9402"][1]]),
    ("evt-9415", "2025-12-01", None, "day", "Franklin O. Adams Jr.'s 1928 house at 418 Blanca Ave permitted for full demolition (BDE-25-0444126) after 2024 storm damage", ["src-1213", "src-0095"], [house_claim_ids["bld-9419"][1]]),
]

events = [{"id": eid, "title": title, "start": st, "end": en, "precision": prec, "source_refs": srefs, "claim_refs": crefs} for eid, st, en, prec, title, srefs, crefs in TIMELINE]

def write_json(path, obj):
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

write_json(CAT_DIR / "sources.json", sources)
write_json(CAT_DIR / "buildings.json", buildings_out)
write_json(CAT_DIR / "people.json", people)
write_json(CAT_DIR / "organizations.json", organizations)
write_json(CAT_DIR / "events.json", events)
write_json(CAT_DIR / "claims.json", claims)
write_json(CAT_DIR / "assets.json", assets)

TIER_LABEL = {
    "tier1_documented_davis": "Documented D. P. Davis / company house",
    "tier2_davis_era_nrhp": "Davis-era house documented in the 1989 National Register forms (built by others)",
    "tier3_davis_era_hcpa_unverified_builder": "Davis-era house (builder not yet verified)",
}
csv_fields = [
    "building_id", "nris_id", "evidence_tier", "tier_label", "dp_davis_documented", "name", "address_current", "address_historic",
    "hcpa_folio", "lat", "lon", "coordinate_basis", "year_built", "year_built_basis",
    "architect", "builder", "style", "original_cost_usd", "original_cost_source",
    "first_owner_or_occupant", "status_today", "demolition_date", "demolition_permit",
    "status_basis", "local_landmark", "nrhp_listed", "photo_count", "summary"
]

geo_features = []
with open(DS_DIR / "dp-davis-houses.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=csv_fields)
    w.writeheader()
    for h in ALL_HOUSES:
        p = by_folio.get(h["folio"])
        lat = float(p["centroid_lat"]) if p and p.get("centroid_lat") else None
        lon = float(p["centroid_lon"]) if p and p.get("centroid_lon") else None
        coord_basis = "HCPA 2026 parcel centroid (not a building survey point)"
        if h["building_id"] == "bld-9412":
            lat, lon = 27.932487, -82.460018
            coord_basis = "City of Tampa GIS AddressPointsInfo & HCPA folio 1948000000 centroid"
        elif h["building_id"] == "bld-9408":
            lat, lon = 27.933107, -82.458968
            coord_basis = "City of Tampa GIS AddressPointsInfo (former Lot 4, merged into folio 1947910100)"
        pc = photo_counts.get(h["building_id"], 0)
        row = {
            "building_id": h["building_id"], "nris_id": h["nris_id"], "evidence_tier": h["evidence_tier"], "tier_label": TIER_LABEL[h["evidence_tier"]], "dp_davis_documented": "yes" if h["evidence_tier"] == "tier1_documented_davis" else "no",
            "name": h["name"], "address_current": h["address_current"], "address_historic": h["address_historic"],
            "hcpa_folio": h["folio"], "lat": f"{lat:.6f}" if lat is not None else "", "lon": f"{lon:.6f}" if lon is not None else "",
            "coordinate_basis": coord_basis, "year_built": h["year_built"], "year_built_basis": h["year_built_basis"],
            "architect": h["architect"], "builder": h["builder"], "style": h["style"],
            "original_cost_usd": h["original_cost_usd"], "original_cost_source": h["original_cost_source"],
            "first_owner_or_occupant": h["first_owner"], "status_today": h["status_today"],
            "demolition_date": h["demolition_date"], "demolition_permit": h["demolition_permit"],
            "status_basis": h["status_basis"], "local_landmark": h["local_landmark"],
            "nrhp_listed": h["nrhp_listed"], "photo_count": pc, "summary": h["summary"]
        }
        w.writerow(row)
        if lat is not None and lon is not None:
            geo_features.append({
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]},
                "properties": {
                    "feature_id": f"geo-{h['building_id']}",
                    "building_id": h["building_id"],
                    "place_ref": h["section_ref"],
                    "source_refs": list(dict.fromkeys([h["src_id"], "src-0095"])),
                    "depicted_start": str(h["year_built"]),
                    "depicted_end_exclusive": h["demolition_date"] or None,
                    "positional_uncertainty_m": 15,
                    "evidence_class": "corroborated_fact" if h["evidence_tier"] != "tier3_davis_era_hcpa_unverified_builder" else "verified_primary_fact",
                    "confidence": "supported" if h["evidence_tier"] != "tier3_davis_era_hcpa_unverified_builder" else "verified",
                    "method": coord_basis,
                    "evidence_tier": h["evidence_tier"],
                    "tier_label": TIER_LABEL[h["evidence_tier"]],
                    "dp_davis_documented": h["evidence_tier"] == "tier1_documented_davis",
                    "name": h["name"],
                    "address": h["address_current"],
                    "hcpa_folio": h["folio"],
                    "year_built": h["year_built"],
                    "architect": h["architect"],
                    "builder": h["builder"],
                    "style": h["style"],
                    "original_cost_usd": int(h["original_cost_usd"]) if h["original_cost_usd"] else None,
                    "first_owner_or_occupant": h["first_owner"],
                    "status_today": h["status_today"],
                    "demolition_date": h["demolition_date"] or None,
                    "nris_id": h["nris_id"] or None,
                    "local_landmark": h["local_landmark"],
                    "photo_count": pc,
                    "summary": h["summary"]
                }
            })

write_json(DS_DIR / "dp-davis-houses.geojson", {"type": "FeatureCollection", "features": geo_features})

media_fields = ["asset_id", "building_id", "address", "year", "date_as_cataloged", "title", "creator", "repository", "rights_status", "license_label", "display_class", "page_url", "image_url", "http_status"]
with open(DS_DIR / "dp-davis-houses-media.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=media_fields)
    w.writeheader()
    for m in sorted(media_rows, key=lambda x: (x["building_id"] or "zzz", x["year"], x["asset_id"])):
        w.writerow(m)

tl_fields = ["event_id", "start", "end", "precision", "title", "source_refs"]
with open(DS_DIR / "dp-davis-program-timeline.csv", "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=tl_fields)
    w.writeheader()
    for eid, st, en, prec, title, srefs, _ in TIMELINE:
        w.writerow({"event_id": eid, "start": st, "end": en or "", "precision": prec, "title": title, "source_refs": ";".join(srefs)})

print(f"Wrote {len(sources)} sources, {len(buildings_out)} buildings, {len(people)} people, {len(organizations)} orgs, {len(events)} events, {len(claims)} claims, {len(assets)} assets.")
print(f"GeoJSON features: {len(geo_features)}, Media rows: {len(media_rows)}, Timeline rows: {len(TIMELINE)}")
print("By tier:", dict(Counter(h["evidence_tier"] for h in ALL_HOUSES)))
print("By status (all 52):", dict(Counter(h["status_today"] for h in ALL_HOUSES)))
print("By status (Core 20):", dict(Counter(h["status_today"] for h in CORE_HOUSES)))
