# Village modern photos (batch 98xx)

Search for modern photographs of the 14 East Davis Boulevard Village buildings that have no archival photo the site can show, limited to photos free to reuse (public domain, CC0, CC BY, CC BY-SA). Requested by Seb on 18 December 2026: he will photograph the buildings himself, and Hattie searches for free ones.

## Result

- **Target buildings with a free modern photo: 0 of 14.** bld-0018, 0019, 0020, 0021, 0022, 0023, 0024, 0025, 0026, 0029, 0030, 0032, 0033, 0034 (clm-9801).
- **Extras for bld-0005 (Bay Isle Building, 238):** six CC BY 2.5 photos by Ebyabe on Wikimedia Commons, 2006 and 2007 (ast-9801 to ast-9806). They are free to reuse, but the site compiler does not accept CC BY 2.5 as an open licence, so they are listed in the media index as credited links. Bay Isle already has archival main photos.
- **Near misses (not free, credited link only):**
  - ast-9807 Flickr "Island Laundry Center", 19 August 2007, JudeanPeoplesFront, CC BY-NC-ND 2.0. Window numbers 216 and 218. Probable bld-0023 and bld-0025.
  - ast-9808 Flickr "Estela's Restaurant" sign, 19 August 2007, JudeanPeoplesFront, CC BY-NC-ND 2.0. Probable bld-0020.
  - ast-9809 Flickr "Alley", 14 August 2019, apalapala, CC BY-NC-SA 2.0. Passage with an overhead sculpture; geotag at the rear corner between bld-0029 and bld-0005. Uncertain.
- **Unreviewed lead:** KartaView (CC BY-SA 4.0) has street-level sequences along East Davis Boulevard from 2016, 2018 and 2020 (src-9805). The image files could not be downloaded from the research machine, so no frame was viewed or catalogued.

## Sources searched

| Source | What was searched | Result |
|---|---|---|
| Wikimedia Commons | Geosearch within 1 km of 27.9260, -82.4533 and four 300 m searches along the street; Category:Davis Islands (Tampa) and subcategories; Category:Bay Isle Commercial Building; prefix listings "Davis Island", "Davis Islands", "Bay Isle", "East Davis"; Wikipedia articles | Six Bay Isle photos (2006-2007). Nothing for the 14. Full-text search was unavailable (Commons search busy error). |
| Flickr | 26 licence-filtered searches: text ("davis islands", "east davis", business names), tags, geo radius and bounding box around the Village | 876 photos screened. No free photo of the 14. Three NC near misses. |
| Openverse | Five searches (anonymous limit) | No Village building photo. |
| KartaView | Public API metadata for sequences near the Village | 272 frames in the Village box, not viewed (storage hosts refused the connection). |
| Mapillary | Graph API | Needs an access token; not checked. |
| Panoramax | API search in the Village box | No images. |
| HCPA | Building photo field (checked in batch 92xx, src-9202) | Null for all 18 parcels; the street-level image is Google's. |

Google Street View stills were not used.

## Files

- `catalog/sources.json`: src-9801 to src-9806
- `catalog/assets.json`: ast-9801 to ast-9809
- `catalog/claims.json`: clm-9801 to clm-9804
- `../datasets/village-media/village-modern-photos-98xx.csv`: candidates and near misses with licence, creator, date, URLs and HTTP status
- `../datasets/village-media/PHOTO_SHOT_LIST.md`: shot list for Seb's own photos

The media index (`datasets/village-media/village-media-index.json` and `village-media-items.csv`) now lists the six Bay Isle photos as credited links on bld-0005 and the three near misses as credited links. No image binaries are committed.

Note for the site build: `scripts/compile-village-media.mjs` accepts only `public_domain` and `CC BY 3.0` for open items. The first push listed ast-9801 to ast-9806 as open, and CI `verify` failed on that assertion. They are now credited links. Recommendation for Seb: add CC BY 2.5 and CC BY 4.0 to the licences map in that script, so CC BY photos, including Seb's own photos if he licenses them CC BY 4.0, can be shown as open items. `research/tools/media/build_village_media_index.py` also leaves CC BY 2.5 out of its OPEN list, and a rebuild would drop the 98xx link notes, so rebuild the index only after checking it. Neither script was changed in this batch.
