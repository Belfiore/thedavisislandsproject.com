# Part B Timeline Gap Research Answers (Batch 130xx)

Date: 2026-12-22  
Base commit: `origin/main` at `45e28bb` (checked against existing catalogs including interwar batch `120xx` and TampaPix S008 claims).  
Source brief: `docs/prompts/island-timeline.md` (Part B, questions B1 through B19) on `origin/claude/funny-pasteur-4h9g0y`.

Every row marked found was verified by opening the URL and matching the verbatim quote on the page or in the downloaded primary PDF/API response. Items that could not be opened or were not found are stated plainly with the archives searched.

## Answers B1 through B19

### B1 (answered with primary source (plus primary conflict))
- **question_id**: B1
- **what_it_says**: DAVIS ISLANDS CIVIC ASSOCIATION, INC. was filed as a Florida Not For Profit Corporation on 15 May 1974 (Document Number 729677, status ACTIVE); however, an earlier Davis Islands Civic Association already appeared as amicus curiae before the Florida Supreme Court on 16 March 1956.
- **exact_quote**: `DAVIS ISLANDS CIVIC ASSOCIATION, INC. ... Document Number 729677 ... Date Filed 05/15/1974 State FL Status ACTIVE`
- **date_stated**: 15 May 1974 (day; corporate filing date)
- **source_title**: Detail by Entity Name: DAVIS ISLANDS CIVIC ASSOCIATION, INC.
- **author**: Florida Department of State, Division of Corporations
- **publisher**: Florida Department of State (Sunbiz)
- **publication_date**: 1974-05-15
- **url**: https://search.sunbiz.org/Inquiry/corporationsearch/SearchResultDetail?aggregateId=domnp-729677-4559b18a-bfa3-4821-8b07-0893cc930ec9&directionType=Initial&inquirytype=EntityName&listNameOrder=DAVISISLANDSBAPTISTCHURCH+N990000054930&searchNameOrder=DAVISISLANDSCIVICASSOCIATION+7296770&searchTerm=DAVIS+ISLANDS+BAPTIST+CHURCH%2C+INC.
- **repository_identifier**: Sunbiz Document Number 729677
- **source_type**: primary: government record
- **how_verified**: I opened the URL and the quote is on the page
- **conflicts**: cfl-1301: Burnham v. Davis Islands, Inc., 87 So. 2d 97, 98 (Fla. 1956) (https://hallapproved.com/fl/cases/supreme/1956/1934163/) records 'Paul Game, Tampa, for Davis Islands Civic Association, amicus curiae' on 16 March 1956, 18 years before the 1974 corporate filing.

### B2 (answered with primary source)
- **question_id**: B2
- **what_it_says**: The Mediterranean Revival Style Buildings of Davis Islands Multiple Property Submission (NRIS 64500118) and the individual nominations for Spanish Apartments (89000968), Palace of Florence Apartments (89000969), and Palmerin Hotel (89000970) were certified by Florida on 16 June 1989, received by NPS on 23 June 1989, and listed on 3 August 1989 (already recorded in repo src-9501..9503 and evt-9411/evt-9517).
- **exact_quote**: `Title: Mediterranean Revival Style Buildings of Davis Islands MPS National Register Information System ID: 64500118 ... Bureau of Historic Preservation date June 16, 1989`
- **date_stated**: 16 June 1989 (certification), 23 June 1989 (NPS receipt), 3 August 1989 (NRHP listing; day)
- **source_title**: National Register of Historic Places Multiple Property Documentation Form (64500118) and Registration Forms (89000968, 89000969, 89000970)
- **author**: Historic Tampa/Hillsborough County Preservation Board / National Park Service
- **publisher**: National Park Service NPGallery
- **publication_date**: 1989-08-03
- **url**: https://npgallery.nps.gov/AssetDetail/NRIS/64500118
- **repository_identifier**: NRIS 64500118 (MPS), 89000968 (Spanish Apartments), 89000969 (Palace of Florence Apartments), 89000970 (Palmerin Hotel)
- **source_type**: primary: government record
- **how_verified**: I opened the URL and the quote is on the page (opened NPGallery AssetDetail pages and downloaded PDFs 64500118_text, 89000968_text, 89000969_text, 89000970_text)
- **conflicts**: None. Note that origin/main already had src-0011 and src-9501..9503; this pass mechanically verified the NPGallery metadata and PDF certification/receipt dates.

### B3 (partly answered (primary FHWA NBI confirms 1966; conflict on 1928 bridge fate; exact opening day not found))
- **question_id**: B3
- **what_it_says**: FHWA National Bridge Inventory records the inbound Davis Island Bridge (Structure 105605) and ramps 105625 and 105626 as built in 1966, while recording the outbound Plant Avenue Bridge Off Davis Island (Structure 105606) as built in 1927 with no reconstruction year entered.
- **exact_quote**: `Davis Island Bridge over Hills. Bay & Bayshore B. ... Structure no. 105605 Built 1966 ... Length 1,329 ft 21 main spans`
- **date_stated**: 1966 (year; NBI built year for 105605, 105625, 105626); 1927 (year; NBI built year for 105606)
- **source_title**: Davis Island Bridge, Hillsborough County, Florida (Structure 105605) and Plant Avenue Bridge (Structure 105606)
- **author**: Federal Highway Administration (National Bridge Inventory) via USBridges.org
- **publisher**: USBridges.org
- **publication_date**: 2025
- **url**: https://usbridges.org/bridge/fl-county-057-bridge-105605
- **repository_identifier**: FHWA NBI FL 105605, 105606, 105625, 105626
- **source_type**: primary: government record (dataset republished online)
- **how_verified**: I opened the URL and the quote is on the page (opened 105605, 105606, 105625, 105626)
- **conflicts**: cfl-1302: Secondary accounts (DICA, Old Tampa Photos) state the 1928 bridge was demolished and replaced by twin 1966 spans, whereas FHWA NBI Structure 105606 (https://usbridges.org/bridge/fl-county-057-bridge-105606) lists Built 1927 with prestressed concrete spans and blank reconstruction year. Exact 1966 opening day and 1928 bridge removal date were not found in open online newspapers.

### B4 (secondary only (primary 1965 newspaper not openly accessible online))
- **question_id**: B4
- **what_it_says**: Old Tampa Photos states the Venetian Apartments at 2 Davis Boulevard were demolished in 1965 after the City Council paid $190,000 for the building and land to make room for the new $1,750,000 eastbound span of the Davis Islands Bridge.
- **exact_quote**: `After a lengthy dispute and a lawsuit alleging fraud, the City Council agreed to pay $190,000 for the structure and the land. It was demolished in 1965 to make room for the new dual-connector, $1,750,000 eastbound side of the Davis Islands Bridge.`
- **date_stated**: 1965 (year)
- **source_title**: Venetian Apartments, 2 Davis Blvd.
- **author**: Chip Weiner (Old Tampa Photos)
- **publisher**: Old Tampa Photos
- **publication_date**: 2025
- **url**: https://www.oldtampaphotos.com/venetian-apartments-2-davis-blvd
- **repository_identifier**: oldtampaphotos.com/venetian-apartments-2-davis-blvd (already in repo as src-9512)
- **source_type**: secondary: website
- **how_verified**: I opened the URL and the quote is on the page
- **conflicts**: No primary 1965 Tampa Tribune or Tampa Times demolition article or city demolition permit was found openly online; searched Google News, USF Digital Commons, and open web.

### B5 (secondary only (primary 1966 newspaper not openly accessible online; address conflict found))
- **question_id**: B5
- **what_it_says**: Old Tampa Photos states the Davis Islands Country Club clubhouse was put up for sale in 1964 and, having no takers, the deteriorated building was demolished in 1966.
- **exact_quote**: `They put the building up for sale in 1964 for use as a church, youth center, or restaurant. Having no takers, the deteriorated building was demolished in 1966. Houses have been built in its place, and its former address of 455 Bosporus no longer exists.`
- **date_stated**: 1966 (year)
- **source_title**: Davis Islands Country Club
- **author**: Chip Weiner (Old Tampa Photos)
- **publisher**: Old Tampa Photos
- **publication_date**: 2023
- **url**: https://www.oldtampaphotos.com/davis-islands-country-club
- **repository_identifier**: oldtampaphotos.com/davis-islands-country-club (already in repo as src-9511)
- **source_type**: secondary: website
- **how_verified**: I opened the URL and the quote is on the page
- **conflicts**: cfl-1304: Existing catalog (bld-9503) and Part B give the former address as 501 Bosphorous Avenue, whereas Old Tampa Photos gives 455 Bosporus. Primary 1966 newspaper report not openly accessible online.

### B6 (answered with primary source (corrects existing catalog))
- **question_id**: B6
- **what_it_says**: The Florida Supreme Court in Burnham v. Davis Islands, Inc. (87 So. 2d 97) established that Davis Islands, Inc. operated the golf course until 31 December 1954 and that Davis Islands, Inc. and Byars-Thompson, Inc. recorded the residential subdivision plat on 29 April 1955.
- **exact_quote**: `operated a golf course for many years, from the time of its construction shortly after the land was pumped from the bay in the 1920's until December 31, 1954. ... On April 29, 1955, appellees placed of record a plat showing the proposed division of the area`
- **date_stated**: 31 December 1954 (closure, day) and 29 April 1955 (subdivision plat recorded, day)
- **source_title**: Burnham v. Davis Islands, Incorporated, 87 So. 2d 97 (Fla. 1956)
- **author**: Justice O'Connell, Supreme Court of Florida
- **publisher**: Supreme Court of Florida (via HallApproved / CourtListener)
- **publication_date**: 1956-03-16
- **url**: https://hallapproved.com/fl/cases/supreme/1956/1934163/
- **repository_identifier**: 87 So. 2d 97 (Fla. 1956); CourtListener 1934163
- **source_type**: primary: government record (state supreme court opinion)
- **how_verified**: I opened the URL and the quote is on the page
- **conflicts**: cfl-1303: Corrects existing evt-9510 and secondary accounts stating the golf course closed and was subdivided in 1950. The court notes appellant Burnham heard rumors of subdivision as early as 1950, but actual operation continued through 31 December 1954.

### B7 (partly answered (primary HCAA Master Plan & existing 120xx pack; primary opening-day newspaper still needed))
- **question_id**: B7
- **what_it_says**: Existing interwar batch 120xx (clm-12020..12026, evt-12010) and the HCAA Master Plan document construction beginning June 1934 ($426,264 WPA project), operational status in early 1937, and formal dedication 27-29 November 1937, while USF florida_photograph/81 is cataloged circa 1935 and Wikipedia/Living New Deal state main airport 1935-1945.
- **exact_quote**: `In recognition of the need for a public use airport, the City of Tampa made plans to utilize WPA funds to construct a new airport in the Tampa area. ... Once completed, the overall construction costs amounted to $426,264.`
- **date_stated**: 1935 (circa, USF photo/Wikipedia), early 1937 (operational, Kite-Powell), 27-29 November 1937 (dedication program, clm-12022)
- **source_title**: 2015 Master Plan Update for Peter O. Knight Airport (March 2018) and USF Florida Photograph Collection Item 81
- **author**: Hillsborough County Aviation Authority (HCAA)
- **publisher**: Hillsborough County Aviation Authority (tampaairport.com)
- **publication_date**: 2018-03
- **url**: https://www.tampaairport.com/sites/default/files/HCAA%20MP%20-%20TPF%20%20-%20Peter%20O%20Knight%20-%20March%202018.pdf
- **repository_identifier**: HCAA MP - TPF - Peter O Knight - March 2018 (already src-12010); USF florida_photograph/81 (src-13013)
- **source_type**: primary: government agency master plan (secondary for 1930s history) and archival photograph
- **how_verified**: I opened the URL and the quote is on the page (downloaded PDF and extracted text; opened USF florida_photograph/81)
- **conflicts**: 1935 vs. 1936 vs. 1937 opening-to-traffic discrepancy remains unresolved without a 1935-1937 Tampa Tribune or WPA completion report (tracked in acquisition queue A12003).

### B8 (not found in open primary 1924 newspapers (secondary only in existing catalog))
- **question_id**: B8
- **what_it_says**: Primary 4-6 October 1924 Tampa Tribune or D. P. Davis Properties newspaper advertisements were not found openly online; existing catalog evt-0016 (src-0001, src-0002) cites secondary Sunland Tribune articles quoting the 5 October 1924 Tampa Tribune headline '$1,683,582 In 3 Hours' for the 300 Hyde Park Section lots.
- **exact_quote**: `not found (open primary 4-6 October 1924 newspaper not accessible without paywall)`
- **date_stated**: 4 October 1924 (in existing secondary sources src-0001, src-0002)
- **source_title**: Not found in open primary archives (searched Library of Congress Chronicling America, UF Florida Digital Newspaper Library, and open web)
- **author**: N/A
- **publisher**: N/A
- **publication_date**: N/A
- **url**: https://digitalcommons.usf.edu/sunlandtribune/vol18/iss1/8
- **repository_identifier**: Existing secondary ref: USF Sunland Tribune vol. 18, iss. 1, art. 8 (src-0002)
- **source_type**: secondary: later history (primary 1924 Tampa Tribune paywalled on Newspapers.com or microfilm)
- **how_verified**: I could not open a primary 4-6 October 1924 Tampa newspaper (Chronicling America JSON returned 404/timeout; UF FDNL did not return the Oct 4-6 1924 Tampa Tribune issue)
- **conflicts**: Secondary articles cite $1,683,000 vs. headline figure $1,683,582; requires Tampa Tribune Oct 4-6, 1924 microfilm or library access.

### B9 (not found in open primary 1925 newspapers (secondary only in existing catalog))
- **question_id**: B9
- **what_it_says**: Primary 24-25 October 1925 Tampa newspaper reports of the $18,138,000 sellout were not found openly online; existing catalog evt-0022 rests on NRHP MPS 64500118 (src-0011) and Covington's Sunland Tribune article citing the 25 October 1925 Tampa Tribune.
- **exact_quote**: `not found (open primary October 1925 newspaper not accessible without paywall)`
- **date_stated**: 24 October 1925 (in existing secondary sources src-0001, src-0011)
- **source_title**: Not found in open primary archives (searched LOC Chronicling America, UF Florida Digital Newspaper Library, and open web)
- **author**: N/A
- **publisher**: N/A
- **publication_date**: N/A
- **url**: https://npgallery.nps.gov/AssetDetail/NRIS/64500118
- **repository_identifier**: Existing secondary ref: NRIS 64500118 (src-0011 / src-13003)
- **source_type**: secondary: later history (primary 1925 Tampa Tribune paywalled or microfilm)
- **how_verified**: I could not open a primary October 1925 Tampa newspaper
- **conflicts**: None beyond lack of direct primary newspaper verification.

### B10 (not found in open primary 1924 newspapers (secondary only in existing catalog))
- **question_id**: B10
- **what_it_says**: Primary November 1924 Tampa newspaper reports of the temporary wooden bridge from De Leon Street opening 8 November 1924 were not found openly online; existing catalog evt-0019 rests on Sunland Tribune (src-0002) and Burgert Brothers photograph HCPLC 4356.
- **exact_quote**: `not found (open primary November 1924 newspaper not accessible without paywall)`
- **date_stated**: 8 November 1924 (in existing secondary source src-0002)
- **source_title**: Not found in open primary archives (searched LOC Chronicling America, UF Florida Digital Newspaper Library, and open web)
- **author**: N/A
- **publisher**: N/A
- **publication_date**: N/A
- **url**: https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4356/
- **repository_identifier**: Existing photo ref: HCPLC Burgert Brothers id 4356
- **source_type**: secondary: later history (primary 1924 newspaper not openly online)
- **how_verified**: I could not open a primary November 1924 Tampa newspaper
- **conflicts**: None beyond lack of direct primary newspaper verification.

### B11 (answered with primary sources (two 1926 newspapers directly disagreeing))
- **question_id**: B11
- **what_it_says**: Two primary Washington, D.C. newspapers of 13-14 October 1926 both place D. P. Davis's loss from the S. S. Majestic on Wednesday, 13 October 1926, but disagree on cause: The Evening Star (13 Oct) reports he fell overboard per an employee radiogram, while The Washington Times (14 Oct) quotes Commander Metcalf's official wireless saying he jumped through a cabin port.
- **exact_quote**: `David P. Davis, first class, jumped through cabin port this morning (Wednesday). Thorough investigation. Details very vague. Witness ill, hence cause of delay.`
- **date_stated**: Wednesday, 13 October 1926 (day; stated in both 13 Oct and 14 Oct 1926 dispatches)
- **source_title**: The Washington Times (14 October 1926, p. 5) and The Evening Star (13 October 1926, p. 7)
- **author**: Commander Metcalf (quoted in Washington Times) / Associated Press (Evening Star)
- **publisher**: The Washington Times / The Evening Star (Washington, D.C.), via History Worm
- **publication_date**: 1926-10-14
- **url**: https://www.historyworm.com/gazete/washington_times_1902/1926-10-14/5
- **repository_identifier**: washington_times_1902/1926-10-14/5 and evening_star/1926-10-13/7
- **source_type**: primary: newspaper of the day
- **how_verified**: I opened the URL and the quote is on the page (opened both Evening Star 1926-10-13 p. 7 and Washington Times 1926-10-14 p. 5)
- **conflicts**: Strengthens cfl-9903: Evening Star (https://www.historyworm.com/gazete/evening_star/1926-10-13/7) says 'Falls From Liner' and quotes Schilder/Montayne radiogram 'Dave lost overboard early this morning', whereas Washington Times quotes Commander Metcalf's 'jumped through cabin port'. Both date the loss to Wednesday, 13 October 1926, disagreeing with secondary accounts (and evt-0024) citing 12 October 1926.

### B12 (not found in open primary 1945 newspapers (secondary only in existing catalog))
- **question_id**: B12
- **what_it_says**: Primary 23 October 1945 Tampa Tribune coverage of W. Howard Frankland's group buying Davis Islands, Inc. on 22 October 1945 was not found openly online; existing catalog evt-0028 and clm-12032 rest on Kite-Powell's Sunland Tribune essay (already queued as A12019).
- **exact_quote**: `not found (open primary October 1945 Tampa newspaper not accessible without paywall)`
- **date_stated**: 22 October 1945 (in existing secondary source src-0004 / clm-12032)
- **source_title**: Not found in open primary archives (searched Google News, USF Digital Commons, UF FDNL, and open web)
- **author**: N/A
- **publisher**: N/A
- **publication_date**: N/A
- **url**: https://digitalcommons.usf.edu/cgi/viewcontent.cgi?article=1347&context=sunlandtribune
- **repository_identifier**: Existing secondary ref: Sunland Tribune article 1347 (src-0004)
- **source_type**: secondary: later history (primary Oct 23, 1945 Tampa Tribune paywalled or microfilm)
- **how_verified**: I could not open a primary October 1945 Tampa newspaper
- **conflicts**: None beyond lack of direct primary newspaper verification.

### B13 (partly answered (primary 1967 demolition photograph proves demolition after fire; primary Jan 1967 newspaper not openly online))
- **question_id**: B13
- **what_it_says**: A 1967 George Skip Gandy IV photograph at USF Digital Commons documents the Davis Islands Coliseum Bowling building during active demolition with its roof in mid-collapse, proving standing structure remained to be demolished after the January 1967 fire rather than burning completely to the ground.
- **exact_quote**: `The Davis Islands Coliseum Bowling building during demolition, with a section of the roof in mid-collapse. Debris and wood are scattered`
- **date_stated**: 1967 (cataloged 01-01-1967, year)
- **source_title**: Davis Islands Coliseum Bowling Demolition, Tampa, Florida
- **author**: Gandy, George Skip, IV
- **publisher**: University of South Florida Libraries Digital Commons (Gandy Collection)
- **publication_date**: 1967-01-01
- **url**: https://digitalcommons.usf.edu/exhibit/gandy-collection/street-scenes/davis-islands-coliseum-bowling-demolition-tampa-florida/
- **repository_identifier**: gandy-collection/street-scenes/davis-islands-coliseum-bowling-demolition-tampa-florida
- **source_type**: primary: photograph
- **image.creator**: George Skip Gandy IV
- **image.date_as_catalogued**: 01-01-1967
- **image.rights_statement**: Gandy Collection, USF Libraries; rights unsettled per cfl-4204 (link only until USF confirms per-item licence)
- **image.licence_url**: (none on item page)
- **image.image_page_url**: https://digitalcommons.usf.edu/exhibit/gandy-collection/street-scenes/davis-islands-coliseum-bowling-demolition-tampa-florida/
- **how_verified**: I opened the URL and the quote is on the page
- **conflicts**: Secondary accounts (Old Tampa Photos) say the Coliseum 'burned to the ground' on 26 January 1967, whereas the 1967 Gandy photograph proves walls and roof sections stood to be demolished afterwards. Primary 26-28 January 1967 Tampa Tribune fire reports were not found openly online.

### B14 (partly answered (1945 cleared, 1960s-1970s link-only unsettled, 2008-2024 cleared; 1980s-1990s remain a gap; Florida Memory 403))
- **question_id**: B14
- **what_it_says**: Verified 1945 Burgert Brothers photo (No Copyright - United States), seven 1960s-1970s USF Gandy aerial/demolition views (rights unsettled per cfl-4204, link only), and seven new 2008-2022 Wikimedia Commons openly licensed Davis Islands photos (CC BY / CC BY-SA / CC0); 1980s-1990s openly licensed Davis Islands photos were not found, and Florida Memory returned HTTP 403 to automated fetches.
- **exact_quote**: `An aerial view of Dr. Martin's home located on Davis Island, surrounded by other waterfront properties.`
- **date_stated**: 1945-09-05 (1940s), 1960/1967/1970 (1960s-1970s), 2008-2022 (2000s-2020s)
- **source_title**: Multiple verified repository items (USF burgert/228, USF gandy_aerials/1028 & 317-322, and 7 Wikimedia Commons files)
- **author**: Burgert Brothers; George Skip Gandy IV; Wikimedia Commons contributors
- **publisher**: USF Digital Commons; Wikimedia Commons
- **publication_date**: 1945-2022
- **url**: https://digitalcommons.usf.edu/gandy_aerials/1028/
- **repository_identifier**: ast-13001 through ast-13016 (see post-1960 inventory table)
- **source_type**: primary: photograph
- **image.creator**: Burgert Brothers (1945); George Skip Gandy IV (1960s-1970s); Wikimedia contributors (2008-2022)
- **image.date_as_catalogued**: 1945-09-05; circa 1960s-1970s; 2008-2022
- **image.rights_statement**: No Copyright - United States (burgert/228); Unsettled per cfl-4204 (gandy_aerials); CC BY 2.0 / CC BY-SA 2.0, 3.0, 4.0 / CC0 1.0 (Wikimedia Commons)
- **image.licence_url**: https://rightsstatements.org/vocab/NoC-US/1.0/
- **image.image_page_url**: https://digitalcommons.usf.edu/gandy_aerials/1028/
- **how_verified**: I opened the URL and the quote is on the page (all 16 USF and Wikimedia items verified; Florida Memory 68250 and 33633 returned HTTP 403 and were not counted as verified)
- **conflicts**: Florida Memory automated fetches failed with HTTP 403 (needs browser check); 1980s and 1990s openly licensed Davis Islands photos remain unfound in open collections.

### B15 (answered with primary federal public-domain photographs)
- **question_id**: B15
- **what_it_says**: FEMA Media Library (photos 57496, 57498, 57499) and DVIDS (Photo ID 8740472, VIRIN 241029-O-LR493-8149) hold public-domain federal photographs by Liz Roll showing FEMA Disaster Survivor Assistance teams canvassing Davis Islands neighborhoods on 28-29 October 2024 following Hurricane Milton.
- **exact_quote**: `Tampa, Fla (October 29, 2024) - FEMA Disaster Survivor Assistance teams are canvassing Davis Islands neighborhoods to let hurricane survivors know about FEMA assistance that is available. (FEMA Photo by Liz Roll/Released)`
- **date_stated**: 28-29 October 2024 (day; DVIDS Date Taken 10.28.2024, caption October 29, 2024)
- **source_title**: Disaster Survivor Assistance Teams Canvass Davis Islands Neighborhoods [Image 4 of 4] (and FEMA 001, 003, 004)
- **author**: Liz Roll (FEMA)
- **publisher**: DVIDS / Federal Emergency Management Agency (FEMA.gov)
- **publication_date**: 2024-11-06
- **url**: https://www.dvidshub.net/image/8740472/disaster-survivor-assistance-teams-canvass-davis-islands-neighborhoods
- **repository_identifier**: DVIDS Photo ID 8740472; VIRIN 241029-O-LR493-8149; FEMA Photos 57496, 57498, 57499
- **source_type**: primary: photograph (U.S. federal government)
- **image.creator**: Liz Roll (FEMA)
- **image.date_as_catalogued**: 2024-10-28 (DVIDS) / 2024-10-29 (FEMA caption)
- **image.rights_statement**: PUBLIC DOMAIN (explicitly stated on DVIDS page; FEMA Photo by Liz Roll/Released)
- **image.licence_url**: https://www.dvidshub.net/image/8740472/disaster-survivor-assistance-teams-canvass-davis-islands-neighborhoods
- **image.image_page_url**: https://www.dvidshub.net/image/8740472/disaster-survivor-assistance-teams-canvass-davis-islands-neighborhoods
- **how_verified**: I opened the URL and the quote is on the page (opened DVIDS 8740472 and FEMA 57496, 57498, 57499)
- **conflicts**: Minor date discrepancy of one day between DVIDS Date Taken (10.28.2024) and caption/VIRIN (October 29, 2024 / 241029). No federal Hurricane Helene (Sept 2024) street-level photo explicitly tagged Davis Islands was returned on FEMA/DVIDS.

### B16 (not found (mechanically verified 0 Davis Islands records in live USGS STN API))
- **question_id**: B16
- **what_it_says**: Querying the live USGS Short-Term Network REST API for Event 346 ('2024 Helene') returned 321 high-water marks nationwide and 16 in Florida, with zero (0) high-water marks and zero (0) STN sites in Hillsborough County or on Davis Islands.
- **exact_quote**: `id: 346, name: '2024 Helene', start_date: '2024-09-24T05:00:00Z' (events/346/hwms/?format=json returned 321 records, 0 within Tampa Bay / Davis Islands bbox)`
- **date_stated**: 24 September 2024 (event start date; queried 22 December 2026)
- **source_title**: USGS Short-Term Network (STN) REST API: Event 346 ('2024 Helene') High-Water Marks and Sites
- **author**: U.S. Geological Survey
- **publisher**: U.S. Geological Survey (api.waterdata.usgs.gov/stnservices)
- **publication_date**: 2024-09-24
- **url**: https://api.waterdata.usgs.gov/stnservices/events/346/hwms/?format=json
- **repository_identifier**: STN Event ID 346 (2024 Helene)
- **source_type**: primary: government dataset
- **how_verified**: I opened the URL and mechanically filtered all 321 HWM records and 147 site records in Python
- **conflicts**: Nearest Florida USGS STN Helene HWMs are in Pasco County (New Port Richey, ~28.285 N, -82.732 W) and Sarasota/Manatee County (~27.361 N, -82.622 W); no USGS STN HWM exists on Davis Islands.

### B17 (not found)
- **question_id**: B17
- **what_it_says**: No U.S. government public-domain photograph (DVIDS, af.mil, MacDill AFB) or CC BY photograph of the 20 July 2012 Air Force C-17 Globemaster III (08-8199) landing at Peter O. Knight Airport was found.
- **exact_quote**: `not found`
- **date_stated**: 20 July 2012 (event date in existing evt-11003)
- **source_title**: Not found (searched DVIDS, af.mil, MacDill AFB, Wikimedia Commons API, and open web)
- **author**: N/A
- **publisher**: N/A
- **publication_date**: N/A
- **url**: https://commons.wikimedia.org/wiki/Category:Davis_Islands_(Tampa)
- **repository_identifier**: None found
- **source_type**: N/A
- **how_verified**: Searched DVIDS, af.mil, Wikimedia Commons, and web indexes; existing repo already links press/video coverage in evt-11003
- **conflicts**: None.

### B18 (answered with archival photographs (rights unsettled per cfl-4204; date conflict cfl-1305))
- **question_id**: B18
- **what_it_says**: USF Digital Commons holds six George Skip Gandy IV black-and-white aerial photographs showing Davis Islands Bridge pier construction (gandy_aerials/321, 322, cataloged 1960 / circa 1960s-1970s) and bridge construction (gandy_aerials/317-320, cataloged 1970 / circa 1970s).
- **exact_quote**: `A view of the construction of Davis Islands Bridge piers in Tampa, Florida. Cranes and construction barges are visible, with workers assembling concrete supports for the bridge structure over the water.`
- **date_stated**: 1960 / circa 1960s-1970s (piers 321-322) and 1970 / circa 1970s (bridge 317-320)
- **source_title**: Construction of Davis Islands Bridge Piers, A and B; Construction of Davis Islands Bridge, A-D
- **author**: George Skip Gandy IV
- **publisher**: University of South Florida Libraries Digital Commons (Gandy Photographs - Aerials)
- **publication_date**: 1960
- **url**: https://digitalcommons.usf.edu/gandy_aerials/321/
- **repository_identifier**: Gandy 12_0971 (321), 12_0972 (322), 12_0967 (317), 12_0968 (318), 12_0969 (319), 12_0970 (320)
- **source_type**: primary: photograph
- **image.creator**: George Skip Gandy IV
- **image.date_as_catalogued**: 1960 (circa 1960s-1970s) and 1970 (circa 1970s)
- **image.rights_statement**: Unsettled per cfl-4204 (OAI-PMH omits dc:rights on gandy_aerials; link only until USF confirms per-item licence)
- **image.licence_url**: (none on item page)
- **image.image_page_url**: https://digitalcommons.usf.edu/gandy_aerials/321/
- **how_verified**: I opened the URL and the quote is on the page (opened gandy_aerials/317, 318, 319, 320, 321, 322 and OAI-PMH for 321)
- **conflicts**: cfl-1305: USF catalogs 317-320 as 1970 / circa 1970s, whereas FHWA NBI (src-13005) dates the Davis Island Bridge and ramps to 1966. Rights status is unsettled per cfl-4204.

### B19 (answered with primary public-domain photograph)
- **question_id**: B19
- **what_it_says**: USF Digital Commons holds a Burgert Brothers photograph of Davis Boulevard with the Palace of Florence on the left, dated 5 September 1945 (negative v2233), explicitly marked No Copyright - United States.
- **exact_quote**: `Davis Blvd with the Palace of Florence on the Left, September 5, 1945, A ... Printed from negative v2233. Identifier B29-v-00002233 ... No Copyright - United States`
- **date_stated**: 5 September 1945 (day)
- **source_title**: Davis Blvd with the Palace of Florence on the Left, September 5, 1945, A
- **author**: Burgert Brothers
- **publisher**: University of South Florida Libraries Digital Commons (Burgert Brothers Collection)
- **publication_date**: 1945-09-05
- **url**: https://digitalcommons.usf.edu/burgert/228/
- **repository_identifier**: B29-v-00002233; negative v2233; burgert/228
- **source_type**: primary: photograph
- **image.creator**: Burgert Brothers
- **image.date_as_catalogued**: 1945-09-05
- **image.rights_statement**: No Copyright - United States
- **image.licence_url**: https://rightsstatements.org/vocab/NoC-US/1.0/
- **image.image_page_url**: https://digitalcommons.usf.edu/burgert/228/
- **how_verified**: I opened the URL and the quote is on the page
- **conflicts**: Florida Memory item 68250 (2 January 1948 aerial of Bayshore Blvd. and Davis Islands) returned HTTP 403 to automated fetches and is logged as an unverified lead for browser review.

## Post-1960 Rights-Cleared and Cataloged Photographs Added in Batch 130xx

All 19 assets (`ast-13001` through `ast-13019`) are link-only and verified not to duplicate existing `assets.json` entries. No Newspapers.com, Getty, Alamy, Shutterstock, or newspaper photo store images were used.

| Asset ID | Decade | Date | Subject (Davis Islands, Tampa) | Creator | Rights Status | Licence URL | Image Page URL |
| --- | --- | --- | --- | --- | --- | --- | --- |
| ast-13001 | 1940s | 1945-09-05 | Davis Blvd with Palace of Florence | Burgert Brothers | Public Domain (NoC-US) | https://rightsstatements.org/vocab/NoC-US/1.0/ | https://digitalcommons.usf.edu/burgert/228/ |
| ast-13002..13003 | 1960s | circa 1960s-1970s | Davis Islands Bridge piers construction (A, B) | George Skip Gandy IV | Unsettled (cfl-4204; link only) | (none in OAI) | https://digitalcommons.usf.edu/gandy_aerials/321/ |
| ast-13008 | 1960s | circa 1960s-1970s | Aerial view of waterfront homes on Davis Island | George Skip Gandy IV | Unsettled (cfl-4204; link only) | (none in OAI) | https://digitalcommons.usf.edu/gandy_aerials/1028/ |
| ast-13009 | 1960s | 1967 | Davis Islands Coliseum Bowling demolition | George Skip Gandy IV | Unsettled (cfl-4204; link only) | (none in OAI) | https://digitalcommons.usf.edu/exhibit/gandy-collection/street-scenes/davis-islands-coliseum-bowling-demolition-tampa-florida/ |
| ast-13004..13007 | 1970s* | cataloged 1970 (cfl-1305) | Davis Islands Bridge construction (A-D) | George Skip Gandy IV | Unsettled (cfl-4204; link only) | (none in OAI) | https://digitalcommons.usf.edu/gandy_aerials/317/ |
| ast-13010 | 2000s | 2008-06-16 | Cirrus SR20-GTS at Peter O. Knight Airport | James Willamor | CC BY-SA 2.0 | https://creativecommons.org/licenses/by-sa/2.0/ | https://commons.wikimedia.org/wiki/File:TPF_6-16-08_N80KW_(2669430112).jpg |
| ast-13011 | 2010s | 2015-01-20 | Davis Islands neighborhood view (panoramio 4) | Roman Eugeniusz | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:Davis_Islands,Tampa,Florida,USA._-_panoramio_(4).jpg |
| ast-13012 | 2010s | 2015-01-20 | Davis Islands neighborhood view (panoramio) | Roman Eugeniusz | CC BY-SA 3.0 | https://creativecommons.org/licenses/by-sa/3.0/ | https://commons.wikimedia.org/wiki/File:David_Islands,Tampa,Florida,USA._-_panoramio.jpg |
| ast-13013 | 2010s | 2016-01-03 | Runway 22 at Peter O. Knight Airport | FullmentalFic | CC BY 2.0 | https://creativecommons.org/licenses/by/2.0/ | https://commons.wikimedia.org/wiki/File:Runway_22_(23905369793).jpg |
| ast-13014 | 2010s | 2016-09-17 | ICON A5 aircraft at Peter O. Knight Airport | Michel Curi | CC BY 2.0 | https://creativecommons.org/licenses/by/2.0/ | https://commons.wikimedia.org/wiki/File:ICON_A5_training_aircraft_N74OBA.jpg |
| ast-13015 | 2010s | 2017-09-19 | Peter O. Knight Airport | Whoisjohngalt | CC BY-SA 4.0 | https://creativecommons.org/licenses/by-sa/4.0/ | https://commons.wikimedia.org/wiki/File:Peter_O_Knight_Airport_2017.jpg |
| ast-13016 | 2020s | 2022-07-04 | USCGC Richard Snyder drydock, Seddon Channel | DarkMagicAttacks | CC0 1.0 | https://creativecommons.org/publicdomain/zero/1.0/ | https://commons.wikimedia.org/wiki/File:USCGC_Richard_Snyder_WPC-1127_Drydock.jpg |
| ast-13017..13019 | 2020s | 2024-10-28/29 | FEMA Disaster Survivor Assistance teams on Davis Islands after Hurricane Milton | Liz Roll (FEMA) | Public Domain (US Federal) | https://www.dvidshub.net/image/8740472/disaster-survivor-assistance-teams-canvass-davis-islands-neighborhoods | https://www.fema.gov/fema-media-library/assets/photo/57496 |
