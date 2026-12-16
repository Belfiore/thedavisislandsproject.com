# Batch 4 (Atlas, for Hattie's review): property values, sale histories, more photos, Coliseum, women's club

Prepared 2026-12-16 (America/New_York) at Sebastian's request. Not merged into the catalog: Hattie should review and fold into catalog/manifest. Parcel selection reuses the 2,126 folios from PR #4 (research/datasets/parcels/hcpa-parcels-davis-islands-2026-12-15.csv, City of Tampa Davis Islands neighborhood polygon). Owner, grantor and grantee names were dropped.

## 1. Property values (datasets/property/hcpa-values-davis-islands-2026-12-16.csv)

Source: Hillsborough County HC_Parcels FeatureServer layer 0 (https://maps.hillsboroughcounty.org/arcgis/rest/services/InfoLayers/HC_Parcels/FeatureServer/0), fields JUST, MARKET_VAL, LAND, BLDG, EXF, ASD_VAL, TAX_VAL, retrieved 2026-12-16. The layer does not state the roll year; most likely the 2026 roll (values as of 1 Jan 2026). Confirm against hcpafl.org before publishing.

| Measure (2,126 parcels) | Total |
|---|---|
| Just value (= market value in this layer for every parcel) | $4,527,119,972 |
| Land value | $2,400,065,468 |
| Building value | $2,060,142,306 |
| Assessed value (after Save Our Homes caps) | $3,218,174,674 |
| County taxable value (after exemptions) | $2,262,790,407 |

- Residential only (single family, multi-family incl. condo units, vacant residential/townhome lots): $3,739,812,672 just.
- Single family: 1,629 parcels by land use group ($3,284,123,511); of those with a site address (1,610), median just value $1,204,770; 1,001 are at $1M or more; 126 at $5M or more.
- Largest single parcel: Tampa General Hospital, 1 Tampa General Cir, $365,876,610 just. Next: 825 Severn Ave (government, $161.5M; Peter O. Knight Airport area).
- Highest-valued houses: 58 Bahama Cir $30.0M (built 2011), 52 Ladoga Ave $21.0M, 310 Blanca Ln $18.5M.
- Caveats: 17 parcels carry DOR "invalid code" and 25 have no site address in the layer. Condo units are separate parcels.

## 2. Sale histories (datasets/property/hcpa-sales-history-davis-islands-2026-09-18.csv)

Source: HCPA Public Downloads, allsales_09_18_2026.zip (free; https://downloads.hcpafl.org/), every sale in the appraisal database, file dated 2026-09-18. Sales after about mid-September 2026 are not in it.

- 10,030 sale records for 2,095 of the 2,126 parcels (31 have none). 5,408 are "qualified" (arm's-length) sales; the rest are $100 quitclaims, corrective, multi-parcel, related-party, etc. (QU and reason code kept).
- Coverage is thin before the 1970s: 1 sale in the 1930s, 36 in the 1950s, 117 in the 1960s, then 842 (1970s) rising to 2,000+ per decade from the 1990s. Treat histories as complete only from roughly the late 1970s.
- Qualified sales: 2023: 83 (median $1.40M); 2024: 72 (median $2.24M); 2025: 81 (median $1.20M); 2026 through early Sept: 86 (median $1.60M). Single-family-only medians: $1.57M, $2.70M, $1.47M, $1.75M.
- Biggest qualified sales on record: 17 Davis Blvd (office) $22.0M, Aug 2025; 84 Davis Blvd $20.0M, Sep 2021; 78 Adalia Ave $15.0M, Sep 2022; 90 Martinique Ave $14.0M, May 2026.
- Example histories (qualified only): 171 Barbados Ave: $120,000 (1995), $229,900 (2000), $334,800 (2004), $435,000 (2010), $595,000 (2016), $685,000 (2017), $775,000 (2018), $1,325,000 (Dec 2024). 104 Ladoga Ave: $10.8M (Oct 2023), $11.75M (Jun 2024).
- S_AMT on multi-parcel sales is the whole deal price repeated on each parcel; filter QU = Q for charts.

### How a click-a-house sale history would work
Join the sales CSV to parcel polygons (or the centroid_lon/lat already in the values CSV) on folio. On click: show address, year built, just value, then the qualified sales as a timeline (optionally a toggle for all transfers). Polygons are in the same FeatureServer (returnGeometry=true) or the free parcels_12_16_2026.zip shapefile. Refresh by re-downloading allsales (HCPA updates it every few months). No names are needed or should be shown.

## 3. More old photos (datasets/photos/usf-davis-islands-photos-2026-12-16.csv)

Harvested USF Digital Commons OAI-PMH sets burgert and gandy_street for "Davis Island(s)", "Coliseum", "Merry Makers". 82 items (St. Petersburg Coliseum excluded): 44 Burgert Brothers (rights NoC-US, No Copyright - United States, per USF item page) and 38 Gandy (CC BY 3.0, checked on each item page). 71 are not yet in catalog/assets.json by title. Preview JPGs (about 400 px) saved on the box at /workspace/davis-islands/data/photos/usf-photos/ (not committed; ADR-0006 says images go to R2). Full-resolution URLs are in the CSV; direct full-res downloads returned HTTP 403 to scripted requests.

Highlights: Davis Islands Coliseum exterior 1926 (burgert/787) and 5 Oct 1927 (burgert/55); Coliseum dance hall 23 Mar 1926 (burgert/33); marshland site 1924; Big Island and Little Grassy Island before dredging, 4 Feb 1925; dredging 1 Feb 1925; aerials 1927, 1936, 1940, 1958; Country Club and Verbena del Tabaco festival 1928-1938; Peter O. Knight Airport 1938, 1940; Gandy 1960-1973 street scenes (Davis Island Hotel, Pharmacy, Wee-Wash-It, Savoy model).

Also found, not downloaded: HCPLC Burgert collection (digitalcollections.hcplc.org, CONTENTdm) has 17 Coliseum items (1926 auto show, 1929 Hell Harbor Ball, 1932 Beecroft-Florida studio, 1927 Boy Scouts) and 5 Merrymakers items (1926 exterior, lounge, reception hall; 1931 members; 1939). HCPLC rights field is blank; treat as permission-needed. Florida Memory PR79109 (Coliseum interior, c.1925; note says "burned on January 26, 1967") and RC11071 (aerial 12 Jun 1927); LoC 95521370 (harbor with Davis Island, c.1926). Florida Memory and loc.gov returned 403 to scripted fetches.

### Catalog correction for Hattie
USF Gandy/Burgert URLs in assets.json use the internal article number, not the item number. Item = article - 999. Example: ast-0057 "Coliseum Bowling Demolition" points to gandy_street/2053, which is actually "Construction Progress of Del Lago Apartments" (CC BY-NC-SA); the real item is https://digitalcommons.usf.edu/gandy_street/1054 (CC BY 3.0). Same for ast-0056 (2988 should be 1989) and ast-0058 (2982 should be 1983); recheck all USF links.

## 4. The entertainment venue that burned: Davis Islands Coliseum

- What: Moorish/Mediterranean-style dance and event hall, about 40,000 sq ft, built by the Davis Islands Coliseum Corporation (stock sale, $450,000). Grand opening 15 Dec 1925 ("World's Greatest Dance Coliseum"). Address given as 90 Chesapeake Ave at Danube (TBHC); Burgert captions say Danube Ave and Chesapeake Ave; Beecroft studio caption 412 Chesapeake.
- Uses: dances, Gasparilla coronation balls, auto shows, conventions; 1932 Beecroft-Florida movie studio lease (no film produced); roller skating rink from 1936 (run by Harry J. Warner for 20+ years); then a 36-lane bowling center with Peacock Lounge ("Coliseum Bowling" in Gandy photo titles).
- Closure: bowling closed May 1965 after a Brunswick federal court order (oldtampaphotos). TBHC: new owners defaulted, Warner took it back; city refused rezoning for a grocery and refused to buy it; vacant about 18 months.
- Fire: documented. Night of 26 Jan 1967, started about 9:30 pm, burned undetected for over an hour; 23 trucks and 100+ firefighters; visible from Sulphur Springs and St. Petersburg; fire marshal Joe Gomez ruled vandals caused it. Building was uninsured. Remains demolished (Gandy photo 1967). Townhouses built on the site in the late 1970s.
- Sources: Rodney Kite-Powell (TBHC), via https://dicivic.org/davis-islands-coliseum; https://www.oldtampaphotos.com/davis-islands-coliseum; Florida Memory PR79109 note.
- Conflicts: sale date 1959 (oldtampaphotos) vs 1963 for $100,000 (TBHC); Sunland Tribune (Kite-Powell article) says destroyed "in the mid 1970s", contradicted by the 1967 date in TBHC, Florida Memory and the 1967 Gandy demolition photo. The catalog note on bld-0006 ("burned in the 1970s") should become 26 Jan 1967.

## 5. Women's counterpart to the Merry Makers

No source found that names a women's club as the Merry Makers' counterpart on Davis Islands. Two leads:
1. Catholic Women's Club clubhouse, 31 Aegean Ave (1926). Two walking tours (floridahistory.org tour; Steve Rajtar 2007 trail) say it was built 1926 as the Catholic Women's Club and later converted to a residence. HCPA: single family, year built 1925, 2,962 sq ft; earliest sale on file 1988. The club (Catholic Women's Club of Hillsborough County) was formed 1924 at Sacred Heart (St. Petersburg DCCW history). When it left the building is not found. No photo found in USF or HCPLC Burgert by title.
2. Willie Lowry's clubs: Florida Historical Quarterly 77:4 ("Clubwomen and Civic Activism: Willie Lowry and Tampa's Club Movement") says Lowry founded the "Merry Makers" for her sons and the "Would-Be-Good" club for her daughters (ages 9-15). Whether that Merry Makers is the same club as the 1926 Davis Islands Merry Makers Club is not confirmed, and no Davis Islands location for Would-Be-Good was found.
Next step: Tampa Tribune / Tampa Times 1926-1930 society pages (paid on newspapers.com, skipped) or free Chronicling America if it covers Tampa then.
