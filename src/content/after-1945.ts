// The After 1945 series: ten chapters inside /stories.
//
// Every paragraph lists the records behind it. Existing catalog ids are reused where the
// repo already has them. New sources for this series live here, not under research/, because
// research/ is checksum-tracked. tests/after-1945.test.ts checks that each id exists, that
// each number in a paragraph appears in a record it cites, and that the copy keeps the house voice.
type ViewPhoto = {
  id: string
  src: string
  alt: string
  title: string
  creator: string
  date: string
  dateNote: string
  repository: string
  identifier: string
  rightsLabel: string
  license: string | null
  page: string
}

export type EvidenceClass =
  | 'verified_primary_fact'
  | 'corroborated_fact'
  | 'interpretation'
  | 'estimate'
  | 'community_recollection'
  | 'unverified_assertion'
  | 'speculation'
  | 'unknown'
export const evidenceText: Record<EvidenceClass, string> = {
  verified_primary_fact: 'Primary record',
  corroborated_fact: 'Corroborated',
  interpretation: 'Interpretation',
  estimate: 'Estimate',
  community_recollection: 'Recollection',
  unverified_assertion: 'Unverified',
  speculation: 'Speculation',
  unknown: 'Unknown',
}

export type Ref = string
export type SeriesSource = {
  id: string
  title: string
  href: string
  repository: string
  date: string
  note: string
}
export type SeriesClaim = {
  id: string
  value: string
  citation: string
  evidence_class: EvidenceClass
  source_refs: string[]
}
export type SeriesConflict = {
  id: string
  title: string
  sides: string
  reason: string
  status: string
}
export type TimelineEvent = {
  id: string
  title: string
  start: string
  end: string | null
  precision: string
  evidence_class: EvidenceClass
  sources: string[]
}
export type SeriesLink = {
  id: string
  title: string
  creator: string
  date: string
  repository: string
  rightsLabel: string
  page: string
  note: string
  assetType: 'video' | 'photograph' | 'film'
}
export type SeriesPhoto = ViewPhoto & { credit: string; claim?: string; sources: string[] }

export const seriesSources: SeriesSource[] = [
  {
    id: 'src-0004',
    title: 'The Continued Evolution of Davis Islands, 1931-1961',
    href: 'https://digitalcommons.usf.edu/sunlandtribune/vol27/iss1/9',
    repository: 'USF Digital Commons',
    date: 'Sunland Tribune vol. 27',
    note: 'Already in the repo. The 1945 sale is catalogued from this article. The Civic Association reprint of Kite-Powell’s 1950s essay was read for the building counts.',
  },
  {
    id: 'src-kite-1950s',
    title: 'Davis Islands in the 1950s',
    href: 'https://dicivic.org/davis-islands-in-the-1950s',
    repository: 'Davis Islands Civic Association',
    date: 'undated reprint',
    note: 'Rodney Kite-Powell, Tampa Bay History Center. Read December 21, 2026.',
  },
  {
    id: 'src-9505',
    title: 'Davis Islands Golf Course',
    href: 'https://dicivic.org/davis-islands-golf-course',
    repository: 'Davis Islands Civic Association',
    date: '2007',
    note: 'Rodney Kite-Powell. Already catalogued as src-9505. This essay says the city owned the course. The 1956 Florida Supreme Court opinion says otherwise.',
  },
  {
    id: 'src-burnham-1956',
    title: 'Burnham v. Davis Islands, Inc., 87 So. 2d 97 (Fla. 1956)',
    href: 'https://www.courtlistener.com/opinion/1934163/burnham-v-davis-islands-incorporated/',
    repository: 'Supreme Court of Florida, via CourtListener',
    date: '1956-03-16',
    note: 'Opinion of Justice O\'Connell, decided March 16, 1956. Read December 22, 2026, on CourtListener, OpenJurist and HallApproved. The court says Davis Islands, Inc. operated the golf course until December 31, 1954, and that the plat was recorded April 29, 1955.',
  },
  {
    id: 'src-9511',
    title: 'Davis Islands Country Club',
    href: 'https://www.oldtampaphotos.com/davis-islands-country-club',
    repository: 'Old Tampa Photos',
    date: '2023',
    note: 'Chip Weiner. Link only. Already catalogued as src-9511.',
  },
  {
    id: 'src-9507',
    title: 'Apartments and Hotels on Davis Islands',
    href: 'https://dicivic.org/apartments-and-hotels-on-davis-islands',
    repository: 'Davis Islands Civic Association',
    date: 'undated reprint',
    note: 'Rodney Kite-Powell. Biscayne Hotel later used by Berkeley, then demolished.',
  },
  {
    id: 'src-11003',
    title: 'Berkeley Preparatory School, Davis Islands',
    href: 'https://www.oldtampaphotos.com/berkeley-preparatory-school-davis-islands',
    repository: 'Old Tampa Photos',
    date: '2023',
    note: 'Chip Weiner. Link only. Already catalogued as src-11003.',
  },
  {
    id: 'src-otp-palmerin',
    title: 'Palmerin Hotel, 115 East Davis Boulevard',
    href: 'https://www.oldtampaphotos.com/palmerin-hotel-115-east-davis-boulevard',
    repository: 'Old Tampa Photos',
    date: 'undated',
    note: 'Chip Weiner. Link only. Bernie Little, the Islands Club, and Hudson Manor.',
  },
  {
    id: 'src-9512',
    title: 'Venetian Apartments, 2 Davis Blvd.',
    href: 'https://www.oldtampaphotos.com/venetian-apartments-2-davis-blvd',
    repository: 'Old Tampa Photos',
    date: '2025',
    note: 'Chip Weiner. Link only. Already catalogued as src-9512.',
  },
  {
    id: 'src-9508',
    title: 'Davis Islands, Then and Now: the Bridge, the Mirasol and the Tennis Courts',
    href: 'https://dicivic.org/davis-islands-then-and-now-the-bridge-the-mirasol-and-the-tennis-courts',
    repository: 'Davis Islands Civic Association',
    date: '2007',
    note: 'Rodney Kite-Powell. Already catalogued as src-9508. This essay gives 1929 for the first permanent bridge.',
  },
  {
    id: 'src-11006',
    title: 'The Cat Man barge in front of Tampa General',
    href: 'https://www.oldtampaphotos.com/the-cat-man-barge-in-front-of-tampa-general',
    repository: 'Old Tampa Photos',
    date: 'undated',
    note: 'Chip Weiner. Link only. Already catalogued as src-11006.',
  },
  {
    id: 'src-idol-1975',
    title: 'Ill-fated flight led to birth of Universal Heartthrob Austin Idol',
    href: 'https://www.postandcourier.com/sports/wrestling/ill-fated-flight-led-to-birth-of-universal-heartthrob-austin-idol/article_e90dc33a-2551-11ed-b916-034d63a2bcc0.html',
    repository: 'The Post and Courier',
    date: '2022-08-27',
    note: 'Mike Mooneyham, with Idol’s own account of the February 20, 1975 crash.',
  },
  {
    id: 'src-wiki-tp',
    title: 'Peter O. Knight Airport',
    href: 'https://en.wikipedia.org/wiki/Peter_O._Knight_Airport',
    repository: 'Wikipedia',
    date: 'read 2026-12-21',
    note: 'Incidents list. Used with the named contemporary reports, not alone.',
  },
  {
    id: 'src-ntsb-2006',
    title: 'NTSB probable cause, Beech 65-A90-1 N7043G, June 12, 2006',
    href: 'http://www.kathrynsreport.com/2015/03/up-for-sale-davis-islands-house-abc.html',
    repository: 'Kathryn’s Report, reproducing the NTSB report',
    date: '2006 accident, posted 2015-03-31',
    note: 'Accident number MIA06FA117. The house address is in the Tampa Tribune reprint on the same page.',
  },
  {
    id: 'src-tribune-2015',
    title: 'Up for sale: Davis Islands house ABC rebuilt after fatal plane crash',
    href: 'https://insurancenewsnet.com/oarticle/Up-for-sale-Davis-Islands-house-ABC-rebuilt-after-fatal-plane-crash-a-609632',
    repository: 'Tampa Tribune via InsuranceNewsNet',
    date: '2015-03-31',
    note: 'Keith Morelli. Owners, insurance lapse, January 2007 unveiling, memorial, and $889,000 listing.',
  },
  {
    id: 'src-fm-1948',
    title: 'Betty Skelton Day, 1948',
    href: 'https://floridamemory.com/items/show/232397',
    repository: 'Florida Memory, State Archives of Florida',
    date: '1948-07-11',
    note: 'Silent black and white film, 7:38. The record places the air show at Peter O. Knight Airport in Tampa.',
  },
  {
    id: 'src-yt-1948',
    title: 'Betty Skelton Day (July 11, 1948)',
    href: 'https://www.youtube.com/watch?v=7gAIx_k2Gx0',
    repository: 'YouTube, FloridaMemory channel',
    date: '1948-07-11',
    note: 'Excerpt of the Florida Memory film. Linked, not downloaded.',
  },
  {
    id: 'src-yt-2007',
    title: 'Extreme Makeover Home Edition, Davis Island, Tampa 2007',
    href: 'https://www.youtube.com/watch?v=-tHTEbdxzuE',
    repository: 'YouTube',
    date: '2007',
    note: 'News story around the television rebuild. Linked, not downloaded.',
  },
  {
    id: 'src-9509',
    title: 'The Mirasol: Celebrating 100 Years of Davis Islands’ Enduring Landmark',
    href: 'https://tampamagazines.com/the-mirasol/',
    repository: 'Tampa Magazine',
    date: '2026-01-05',
    note: 'Already catalogued as src-9509. The 1962 conversion is in clm-9506.',
  },
  {
    id: 'src-mirasol-2026',
    title: 'Tampa City Council Denies Mirasol Hotel Rezoning',
    href: 'https://tampabayreport.com/articles/tampa-city-council-denies-mirasol-hotel-rezoning',
    repository: 'Tampa Bay Report',
    date: '2026-01-15',
    note: 'One news source for the vote. A second news report was not found in the research.',
  },
  {
    id: 'src-fm-flower',
    title: 'Flower of Tampa, 1958',
    href: 'https://floridamemory.com/items/show/232433',
    repository: 'Florida Memory, State Archives of Florida',
    date: '1958',
    note: 'Listed with Davis Islands as a geographic subject. The excerpt checked in the research does not show the island. Not used as footage of Davis Islands.',
  },
]

export const seriesClaims: SeriesClaim[] = [
  {
    id: 'clm-0089',
    value: 'W. Howard Frankland and three partners acquired Davis Islands, Inc.',
    citation: 'Kite-Powell citing Tampa Morning Tribune, October 23, 1945. The catalog still marks this claim unverified.',
    evidence_class: 'unverified_assertion',
    source_refs: ['src-0004'],
  },
  {
    id: 'clm-after-sale',
    value:
      'Crest View Realty Company bought Davis Islands from Davis Islands, Inc. on October 22, 1945. The ownership group included W. Howard Frankland, J. H. L. French, Wallace C. Tinsley and Alfred Dana. Laursten G. Moore stayed on. The Tampa Morning Tribune reported plans for 100 or more new homes, from $7500 to $15,000 or above, when materials became available.',
    citation: 'Kite-Powell, Davis Islands in the 1950s, dicivic.org.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-kite-1950s', 'src-0004'],
  },
  {
    id: 'clm-after-boom',
    value:
      'More than 200 homes went up between 1946 and 1951, plus eleven apartment buildings, four townhouses and two commercial buildings. Bay Isle at 238 East Davis Boulevard stood alone in the early 1950s. Buildings at 230 and 232 East Davis followed in 1950 and 1951. By 1956 there were 26 business addresses on East Davis Boulevard, including two service stations. Housing inventory reached 861 in 1956. Ranch houses became the norm after the old design approval process ended. By 1961 about 74 percent of the island’s current buildings had been built.',
    citation: 'Kite-Powell, Davis Islands in the 1950s.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-kite-1950s'],
  },
  {
    id: 'clm-after-station',
    value:
      'Kite-Powell’s 1950s essay says Fire Station No. 17 opened in 1958. The landmarks catalog dates the dedication and opening to April 1959.',
    citation: 'dicivic.org 1950s essay; evt-9519.',
    evidence_class: 'unverified_assertion',
    source_refs: ['src-kite-1950s'],
  },
  {
    id: 'clm-9512',
    value:
      'Kite-Powell writes that the nine-hole, 3,060-yard Davis Islands Golf Course, designed by A. W. Tillinghast, opened December 31, 1928, fell into disrepair after the city owned it, and became the Byars-Thompson addition in the mid-1950s. He also writes that Leland Hawes played the course in the early 1950s.',
    citation: 'Kite-Powell via dicivic.org/davis-islands-golf-course. Catalogued as clm-9512. City ownership is contradicted by Burnham v. Davis Islands, Inc. (1956).',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-9505'],
  },
  {
    id: 'clm-after-golf-court',
    value:
      'Burnham v. Davis Islands, Inc., decided March 16, 1956, says Davis Islands, Inc. operated the golf course until December 31, 1954. On April 29, 1955, Davis Islands, Inc., Byars-Thompson, Inc., and Alfred and Bernice Dana recorded a plat dividing that area. The trial court, quoted in the opinion, found that the City of Tampa never took possession and treated the land as private property. Burnham said he had heard rumors of subdivision as early as 1950.',
    citation: 'Burnham v. Davis Islands, Inc., 87 So. 2d 97 (Fla. 1956).',
    evidence_class: 'verified_primary_fact',
    source_refs: ['src-burnham-1956'],
  },
  {
    id: 'clm-after-golf-theory',
    value:
      'Kite-Powell records a theory that the city closed the course rather than let Black golfers play on a municipal course running through a white neighborhood, and says it is just a theory with no supporting evidence.',
    citation: 'Kite-Powell, Davis Islands Golf Course.',
    evidence_class: 'speculation',
    source_refs: ['src-9505'],
  },
  {
    id: 'clm-after-19th',
    value: 'All that survives of the golf course today is the 19th Hole cantina, now a private residence.',
    citation: 'Kite-Powell, Davis Islands Golf Course.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-9505'],
  },
  {
    id: 'clm-9511',
    value:
      'Davis Islands Country Club clubhouse at 501 Bosphorous Ave opened December 1926; later housed Florida Defense Force (1942), Club Copacabana (1947), Islands Terrace Restaurant (1948), Kerenoff School of Ballet (1952), and Davis Memorial Building before demolition in 1966. Old Tampa Photos also uses 455 Bosporus for later views.',
    citation: 'Catalogued as clm-9511 from Kite-Powell and Old Tampa Photos.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-9505', 'src-9511'],
  },
  {
    id: 'clm-after-club-sale',
    value:
      'In 1947 Club Copacabana had an eight-piece orchestra and dancing under the retractable roof. In 1962 the owners offered to donate the building to the county if the county bought the land or offered a trade. The county was not interested. The building was offered for sale in 1964 as a church, youth center or restaurant, found no buyer, and was demolished in 1966.',
    citation: 'Old Tampa Photos, Davis Islands Country Club.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-9511'],
  },
  {
    id: 'clm-11002',
    value: 'Berkeley Preparatory School’s 1962 purchase of the Davis Islands Hotel and Islands Club at 102 Biscayne Ave.',
    citation: 'Old Tampa Photos index entry, catalogued as clm-11002.',
    evidence_class: 'unverified_assertion',
    source_refs: ['src-11003'],
  },
  {
    id: 'clm-after-berkeley',
    value:
      'Plans in 1959 pointed to 6409 Bayshore Boulevard. The school first met at St. Andrew’s parish house, 240 Plant Avenue. Berkeley Preparatory School opened in 1961. Tuition was $1000 a year for grades seven through 12. Edgar T. McCleary was headmaster. In 1962 it bought the three-story Davis Islands Hotel and adjoining Islands Club at 102 Biscayne Ave. The former nightclub became the chapel. The former honeymoon suite became the headmaster’s office. The school leased 6.5 acres at Peter O. Knight for athletic fields. The campus opened in 1963. In 1978 work started on a 33-acre campus on Kelly Road in Town and Country, dedicated April 1979. The Davis Islands building was demolished in 1979. Townhouses followed.',
    citation: 'Old Tampa Photos, Berkeley Preparatory School. Kite-Powell also places Berkeley in the Biscayne and records the demolition.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-11003', 'src-9507'],
  },
  {
    id: 'clm-after-palmerin',
    value:
      'The Palmerin, built 1925, opened in 1926 at 115 East Davis Boulevard. In 1964 Bernie Little bought it and renamed it the Davis Island Motor Hotel. He turned the Rose Room into the Islands Club, which Old Tampa Photos calls the place to be for many partying residents in the 1970s and 1980s. It lasted until 1989. In 1990 work began to turn the building into Hudson Manor.',
    citation: 'Old Tampa Photos, Palmerin Hotel.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-otp-palmerin'],
  },
  {
    id: 'clm-9510',
    value:
      'Venetian Apartments at 2 Davis Blvd built 1925 as a 3-story, 17-unit Mediterranean Revival gateway building; acquired by the City of Tampa for $190,000 and demolished in 1965 for the new eastbound Davis Islands Bridge span. In 1926 apartments rented for $65 a month and up.',
    citation: 'Catalogued as clm-9510.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-9512'],
  },
  {
    id: 'clm-after-venetian',
    value:
      'After a lengthy dispute and a lawsuit alleging fraud, City Council agreed to pay $190,000 for the Venetian and the land. It was demolished in 1965 for the new eastbound span, described as a $1,750,000 connector. The 26-unit Adalia Bayfront Apartments went up near the site. Plans announced in 1982 led to 10-story, 64-unit Adalia Bayfront Condominiums, built from 1984 and opened in 1986. By 1988 most buyers had withdrawn, complaining of quality and architectural problems, and the condos were taken off the market.',
    citation: 'Old Tampa Photos, Venetian Apartments.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-9512'],
  },
  {
    id: 'clm-9514',
    value:
      'Permanent bridge dedicated May 16, 1928 (dicivic.org cites 1929, logged as cfl-9501); the 1920s bridge could not keep up with 1950s traffic; replaced in 1966 by parallel twin-span bridges.',
    citation: 'Catalogued as clm-9514.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-9508'],
  },
  {
    id: 'clm-11005',
    value: 'Gandy Collection view of Gerhard Stiller’s boat moored between Tampa General Hospital and Bayshore Boulevard.',
    citation: 'Old Tampa Photos index, clm-11005.',
    evidence_class: 'unverified_assertion',
    source_refs: ['src-11006'],
  },
  {
    id: 'clm-after-cat',
    value:
      'From the early 1960s to 1975, Gerhard Stiller lived aboard a modified 40-foot World War II landing craft between Tampa General Hospital and Bayshore Boulevard, with up to 40 cats. He rode a fenderless bicycle with a large front basket. He gave one Tampa Tribune interview in the early 1970s. He was found dead aboard in 1975. The Humane Society took the cats.',
    citation: 'Old Tampa Photos, The Cat Man.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-11006'],
  },
  {
    id: 'clm-after-wrestlers',
    value:
      'Before dawn on February 20, 1975, a Cessna 182 flown by Buddy Colt (Ron Read) came down in Hillsborough Bay near Davis Islands after Tampa International told him not to land there in the weather. Bobby Shane (Robert Schoenberger) was killed. Colt, Gary Hart and Mike McCord, later Austin Idol, survived. Idol said he had been booked on a Delta flight and joined the small plane to save 40 or 50 dollars. Hart swam to shore and went to a nearby house for help.',
    citation: 'Post and Courier, August 27, 2022, with Idol’s account. Wikipedia lists the crash as 200 yards short of the runway.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-idol-1975', 'src-wiki-tp'],
  },
  {
    id: 'clm-after-kingair',
    value:
      'On June 12, 2006, about 12:35, a Beech 65-A90-1 King Air on an emergency approach to Peter O. Knight overshot runway 35, contacted a taxiway, hit obstacles and came to rest at a house. The captain was killed and the first officer was seriously injured. The NTSB probable cause cited the captain’s failure to establish a stabilized approach, with propeller low-pitch-stop problems contributing.',
    citation: 'NTSB MIA06FA117, reproduced at Kathryn’s Report.',
    evidence_class: 'verified_primary_fact',
    source_refs: ['src-ntsb-2006'],
  },
  {
    id: 'clm-after-makeover',
    value:
      'The house at 629 E. Davis Blvd. was owned by Thomas and Cynthia Tate. Their homeowners insurance had lapsed. ABC’s Extreme Makeover: Home Edition rebuilt the house, unveiled in January 2007. A memorial near the front steps names Steve Huisman and the co-pilot. The house was listed in 2015 for $889,000.',
    citation: 'Tampa Tribune, March 31, 2015, via InsuranceNewsNet. Wikipedia spells the co-pilot Lauder; the Tribune spells Launder.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-tribune-2015', 'src-wiki-tp'],
  },
  {
    id: 'clm-after-skelton',
    value:
      'Florida Memory holds silent black and white film of Betty Skelton Day, July 11, 1948, at Peter O. Knight Airport in Tampa. The 7:38 film shows the 740th Air Force Band, Skelton in Little Stinker, other aircraft including Blue Angels Bearcats and P-80 jets, a banner plane, and her unsuccessful 3 km speed run in a P-51.',
    citation: 'Florida Memory item 232397.',
    evidence_class: 'verified_primary_fact',
    source_refs: ['src-fm-1948'],
  },
  {
    id: 'clm-9506',
    value: 'Mirasol at 86 East Davis Boulevard, built as a hotel in the 1920s; converted from hotel to apartments in 1962; never listed on the National Register or designated a City of Tampa local landmark.',
    citation: 'Catalogued as clm-9506.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-9509'],
  },
  {
    id: 'clm-after-mirasol-vote',
    value:
      'After a hearing of nearly five and a half hours, with more than 100 speakers, Tampa City Council voted 5-2 early on January 15, 2026 to deny a comprehensive plan amendment and rezoning that would have allowed the Mirasol to become a boutique hotel with up to 116 rooms. The owners cited 2024 storm damage. The building had been apartments since 1962.',
    citation: 'Tampa Bay Report, January 15, 2026. One news source.',
    evidence_class: 'corroborated_fact',
    source_refs: ['src-mirasol-2026', 'src-9509'],
  },
]

export const seriesConflicts: SeriesConflict[] = [
  {
    id: 'cfl-9501',
    title: 'Permanent Davis Islands Bridge dedication year',
    sides: 'Catalog and Burgert records give May 16, 1928. Kite-Powell’s Then and Now essay gives 1929.',
    reason: 'Secondary reprints do not agree.',
    status: 'Open. The 1966 twin spans are not in this conflict.',
  },
  {
    id: 'cfl-after-distance',
    title: 'How far the 1975 wrestlers’ plane came down from shore',
    sides: 'Wikipedia says 200 yards short of the runway. Idol’s account, as printed by the Post and Courier, says 300 yards from shore.',
    reason: 'The two published figures measure different things, or one of them is loose.',
    status: 'Open. The story keeps both figures.',
  },
  {
    id: 'cfl-after-copilot',
    title: 'Spelling of the 2006 co-pilot’s surname',
    sides: 'Wikipedia and the NTSB reprint on Kathryn’s Report use Lauder in some news clippings. The Tampa Tribune of March 31, 2015 spells Launder.',
    reason: 'Contemporary news copy does not agree.',
    status: 'Open. The story uses the Tribune spelling and notes the other.',
  },
  {
    id: 'cfl-after-club-name',
    title: 'The Country Club’s last name before demolition',
    sides: 'The catalog and Old Tampa Photos call it the Davis Memorial Building by the early 1960s. Kite-Powell’s golf essay calls it the Davis Municipal Building.',
    reason: 'Two secondary histories use different names.',
    status: 'Open. Both names are kept.',
  },
  {
    id: 'cfl-after-station',
    title: 'Year Fire Station No. 17 opened',
    sides: 'Kite-Powell’s 1950s essay says 1958. The landmarks catalog dates the opening to April 1959.',
    reason: 'Secondary essay and catalog month do not match.',
    status: 'Open. The boom chapter does not pick one year.',
  },
  {
    id: 'cfl-after-mirasol-units',
    title: 'How many apartments the Mirasol held after 1962',
    sides: 'Tampa Bay Report says 58 units. The landmarks catalog cites a county record of 59 units.',
    reason: 'News copy and the property record differ by one.',
    status: 'Open. The 2026 chapter does not pick a unit count.',
  },
  {
    id: 'cfl-after-golf-owner',
    title: 'Who owned the golf course in the early 1950s',
    sides: 'Kite-Powell writes that the course was public and owned by the city. Burnham v. Davis Islands, Inc. (1956) says Davis Islands, Inc. operated it until December 31, 1954, and quotes the trial court that the City of Tampa never took possession.',
    reason: 'A later secondary essay and a 1956 court opinion do not agree.',
    status: 'The series follows the court opinion for ownership and dates, and keeps Kite-Powell\'s account.',
  },
]

export const timeline: TimelineEvent[] = [
  { id: 'evt-0028', title: 'Frankland group buys Davis Islands, Inc.', start: '1945-10-22', end: '1945-10-23', precision: 'day', evidence_class: 'unverified_assertion', sources: ['src-0004'] },
  { id: 'evt-after-skelton', title: 'Betty Skelton Day air show at Peter O. Knight', start: '1948-07-11', end: '1948-07-12', precision: 'day', evidence_class: 'verified_primary_fact', sources: ['src-fm-1948'] },
  { id: 'evt-9510', title: 'Golf course ran through December 31, 1954; Byars-Thompson plat recorded April 29, 1955', start: '1954-12-31', end: '1955-04-30', precision: 'range', evidence_class: 'verified_primary_fact', sources: ['src-burnham-1956'] },
  { id: 'evt-9519', title: 'Fire Station No. 17 opened', start: '1959-04', end: null, precision: 'month', evidence_class: 'corroborated_fact', sources: ['src-kite-1950s'] },
  { id: 'evt-9511', title: 'Mirasol Hotel converted to apartments', start: '1962', end: null, precision: 'year', evidence_class: 'corroborated_fact', sources: ['src-9509'] },
  { id: 'evt-after-berkeley', title: 'Berkeley Prep buys the Davis Islands Hotel and Islands Club', start: '1962', end: '1963', precision: 'year', evidence_class: 'corroborated_fact', sources: ['src-11003'] },
  { id: 'evt-after-palmerin', title: 'Bernie Little buys the Palmerin and opens the Islands Club', start: '1964', end: '1965', precision: 'year', evidence_class: 'corroborated_fact', sources: ['src-otp-palmerin'] },
  { id: 'evt-9512', title: 'Venetian Apartments demolished for the new eastbound bridge', start: '1965', end: null, precision: 'year', evidence_class: 'corroborated_fact', sources: ['src-9512'] },
  { id: 'evt-9514', title: 'Twin-span bridges completed and Country Club clubhouse demolished', start: '1966', end: null, precision: 'year', evidence_class: 'corroborated_fact', sources: ['src-9508', 'src-9511'] },
  { id: 'evt-after-wrestlers', title: 'Wrestlers’ plane crash in Hillsborough Bay', start: '1975-02-20', end: '1975-02-21', precision: 'day', evidence_class: 'corroborated_fact', sources: ['src-idol-1975'] },
  { id: 'evt-after-cat', title: 'Gerhard Stiller found dead aboard his boat', start: '1975', end: null, precision: 'year', evidence_class: 'corroborated_fact', sources: ['src-11006'] },
  { id: 'evt-after-berkeley-gone', title: 'Former Biscayne Hotel demolished after Berkeley moved out', start: '1979', end: null, precision: 'year', evidence_class: 'corroborated_fact', sources: ['src-11003'] },
  { id: 'evt-after-club-end', title: 'Islands Club closed', start: '1989', end: null, precision: 'year', evidence_class: 'corroborated_fact', sources: ['src-otp-palmerin'] },
  { id: 'evt-after-kingair', title: 'King Air crash at 629 E. Davis Blvd.', start: '2006-06-12', end: '2006-06-13', precision: 'day', evidence_class: 'verified_primary_fact', sources: ['src-ntsb-2006'] },
  { id: 'evt-after-makeover', title: 'Extreme Makeover house unveiled', start: '2007-01', end: null, precision: 'month', evidence_class: 'corroborated_fact', sources: ['src-tribune-2015'] },
  { id: 'evt-after-mirasol', title: 'City Council denies Mirasol hotel rezoning', start: '2026-01-15', end: '2026-01-16', precision: 'day', evidence_class: 'corroborated_fact', sources: ['src-mirasol-2026'] },
]

const photos: SeriesPhoto[] = [
  {
    id: 'ast-9527',
    src: 'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:7768/full/1200,/0/default.jpg',
    alt: 'Bay Isle Commercial Building at 238 East Davis Boulevard, February 28, 1952',
    title: 'Bay Isle Commercial Building at 238 East Davis Boulevard in The Village (February 28, 1952)',
    creator: 'Burgert Brothers',
    date: 'February 28, 1952',
    dateNote: '',
    repository: 'Tampa-Hillsborough County Public Library',
    identifier: 'p15391coll1:7768',
    rightsLabel: 'Credit and link',
    license: null,
    credit: 'Burgert Brothers. Tampa-Hillsborough County Public Library.',
    page: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/7768/',
    sources: ['src-kite-1950s'],
  },
  {
    id: 'ast-9520',
    src: 'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:4243/full/1200,/0/default.jpg',
    alt: 'Davis Islands Country Club, 1926',
    title: 'Exterior view of the Mediterranean Revival Davis Islands Country Club at 501 Bosphorous Ave (1926)',
    creator: 'Burgert Brothers',
    date: '1926',
    dateNote: 'This is the clubhouse as it stood in 1926, not in its later lives.',
    repository: 'Tampa-Hillsborough County Public Library',
    identifier: 'p15391coll1:4243',
    rightsLabel: 'Public domain',
    license: null,
    credit: 'Burgert Brothers. Public domain. Tampa-Hillsborough County Public Library.',
    page: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4243/',
    sources: ['src-9511'],
  },
  {
    id: 'ast-9518',
    src: 'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:4614/full/1200,/0/default.jpg',
    alt: 'Venetian Apartments looking south from the Davis Islands Bridge, 1926',
    title: 'Venetian Apartments looking south from the Davis Islands Bridge (1926)',
    creator: 'Burgert Brothers',
    date: '1926',
    dateNote: 'The building stood until 1965. This photograph is from 1926.',
    repository: 'Tampa-Hillsborough County Public Library',
    identifier: 'p15391coll1:4614',
    rightsLabel: 'Public domain',
    license: null,
    credit: 'Burgert Brothers. Public domain. Tampa-Hillsborough County Public Library.',
    page: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4614/',
    sources: ['src-9512'],
  },
  {
    id: 'ast-9519',
    src: 'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:4285/full/1200,/0/default.jpg',
    alt: 'Venetian Apartments and Spanish Apartments across Hillsborough Bay, 1926',
    title: 'Venetian Apartments and Spanish Apartments waterfront facades across Hillsborough Bay (1926)',
    creator: 'Burgert Brothers',
    date: '1926',
    dateNote: '',
    repository: 'Tampa-Hillsborough County Public Library',
    identifier: 'p15391coll1:4285',
    rightsLabel: 'Public domain',
    license: null,
    credit: 'Burgert Brothers. Public domain. Tampa-Hillsborough County Public Library.',
    page: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4285/',
    sources: ['src-9512'],
  },
  {
    id: 'ast-9320',
    src: 'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:2009/full/1200,/0/default.jpg',
    alt: 'Airplane on the runway at Peter O. Knight Airport, December 20, 1940',
    title: 'Airplane on runway at Peter O. Knight Airport on Davis Islands',
    creator: 'Burgert Brothers',
    date: 'December 20, 1940',
    dateNote: 'Taken before the 1948 air show and the later crashes. It shows the island field, not those events.',
    repository: 'Tampa-Hillsborough County Public Library',
    identifier: 'p15391coll1:2009',
    rightsLabel: 'Public domain',
    license: null,
    credit: 'Burgert Brothers. Public domain. Tampa-Hillsborough County Public Library.',
    page: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/2009',
    sources: ['src-wiki-tp'],
  },
  {
    id: 'ast-9511',
    src: 'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:4242/full/1200,/0/default.jpg',
    alt: 'Mirasol Hotel under construction, January 13, 1926',
    title: 'Mirasol Hotel front facade at 86 Davis Boulevard under construction (January 13, 1926)',
    creator: 'Burgert Brothers',
    date: 'January 13, 1926',
    dateNote: 'The 1926 hotel, not the 2026 hearing.',
    repository: 'Tampa-Hillsborough County Public Library',
    identifier: 'p15391coll1:4242',
    rightsLabel: 'Public domain',
    license: null,
    credit: 'Burgert Brothers. Public domain. Tampa-Hillsborough County Public Library.',
    page: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/4242/',
    sources: ['src-9509'],
  },
  {
    id: 'ast-9515',
    src: 'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:8844/full/1200,/0/default.jpg',
    alt: 'Palmerin Hotel at 115 East Davis Boulevard, November 16, 1926',
    title: 'Palmerin Hotel at 115 East Davis Boulevard featuring its Moorish arched entrance (November 16, 1926)',
    creator: 'Burgert Brothers',
    date: 'November 16, 1926',
    dateNote: 'The 1926 hotel, not the later Islands Club.',
    repository: 'Tampa-Hillsborough County Public Library',
    identifier: 'p15391coll1:8844',
    rightsLabel: 'Public domain',
    license: null,
    credit: 'Burgert Brothers. Public domain. Tampa-Hillsborough County Public Library.',
    page: 'https://digitalcollections.hcplc.org/digital/collection/p15391coll1/id/8844/',
    sources: ['src-otp-palmerin'],
  },
]

export const seriesLinks: SeriesLink[] = [
  {
    id: 'vid-1948-full',
    title: 'Betty Skelton Day, 1948',
    creator: 'Tampa Home Movie, photographed by J. Ficarrotta',
    date: 'July 11, 1948',
    repository: 'Florida Memory',
    rightsLabel: 'Link only. Film not copied into the site.',
    page: 'https://floridamemory.com/items/show/232397',
    note: 'Full 7:38 silent film. Florida Memory places the event at Peter O. Knight Airport in Tampa.',
    assetType: 'film',
  },
  {
    id: 'vid-1948-excerpt',
    title: 'Betty Skelton Day (July 11, 1948)',
    creator: 'FloridaMemory channel',
    date: 'July 11, 1948',
    repository: 'YouTube',
    rightsLabel: 'Link only. Film not copied into the site.',
    page: 'https://www.youtube.com/watch?v=7gAIx_k2Gx0',
    note: 'Excerpt of the same air show film.',
    assetType: 'video',
  },
  {
    id: 'vid-2007-makeover',
    title: 'Extreme Makeover Home Edition, Davis Island, Tampa 2007',
    creator: 'News upload',
    date: '2007',
    repository: 'YouTube',
    rightsLabel: 'Link only. Video not copied into the site.',
    page: 'https://www.youtube.com/watch?v=-tHTEbdxzuE',
    note: 'News story with firefighters who were at the 2006 crash, around the television rebuild.',
    assetType: 'video',
  },
  {
    id: 'vid-2016-iteam',
    title: 'I-Team: Peter O. Knight Airport has history of fatal crashes',
    creator: 'Tampa Bay 28',
    date: 'March 18, 2016',
    repository: 'YouTube',
    rightsLabel: 'Link only. Video not copied into the site.',
    page: 'https://www.youtube.com/watch?v=_WWA46_wKxs',
    note: 'News report on earlier fatal crashes at the airport, including the 2006 crash into this house. Linked, not downloaded.',
    assetType: 'video',
  },
  {
    id: 'lnk-cat-photo',
    title: 'The Cat Man boat between Tampa General and Bayshore Blvd.',
    creator: 'Gandy Collection',
    date: 'about 1970',
    repository: 'Old Tampa Photos, from USF Digital Collection',
    rightsLabel: 'Link only. Photograph not copied.',
    page: 'https://www.oldtampaphotos.com/the-cat-man-barge-in-front-of-tampa-general',
    note: 'The page shows the boat. The site does not copy Old Tampa Photos images.',
    assetType: 'photograph',
  },
  {
    id: 'lnk-berkeley',
    title: 'Berkeley Preparatory School, Davis Islands',
    creator: 'Chip Weiner',
    date: 'page 2023',
    repository: 'Old Tampa Photos',
    rightsLabel: 'Link only. Photographs not copied.',
    page: 'https://www.oldtampaphotos.com/berkeley-preparatory-school-davis-islands',
    note: 'Hotel Biscayne, the school front, and the block today.',
    assetType: 'photograph',
  },
  {
    id: 'lnk-flower',
    title: 'Flower of Tampa, 1958',
    creator: 'Robertson White',
    date: '1958',
    repository: 'Florida Memory',
    rightsLabel: 'Link only. Not shown as Davis Islands footage.',
    page: 'https://floridamemory.com/items/show/232433',
    note: 'Florida Memory lists Davis Islands as a geographic subject. The research could not confirm island footage in the excerpt. The full film still needs watching.',
    assetType: 'film',
  },
]

const find = <T extends { id: string }>(rows: T[], id: string, kind: string) => {
  const row = rows.find((r) => r.id === id)
  if (!row) throw new Error(`Unknown ${kind} ${id}`)
  return row
}
export const seriesClaim = (id: string) => find(seriesClaims, id, 'claim')
export const seriesConflict = (id: string) => find(seriesConflicts, id, 'conflict')
export const seriesSource = (id: string) => find(seriesSources, id, 'source')
export const seriesLink = (id: string) => find(seriesLinks, id, 'link')
export function photo(id: string): SeriesPhoto {
  return find(photos, id, 'photograph')
}

export type Block =
  | { kind: 'text'; heading?: string; paragraphs: string[]; refs: Ref[] }
  | { kind: 'figure'; photos: string[] }
  | { kind: 'links'; ids: string[] }
  | { kind: 'quote'; text: string; source: string; refs: Ref[] }
  | {
      kind: 'myth'
      myth: string
      record: string
      body: string[]
      refs: Ref[]
      link?: { href: string; label: string }
    }
  | {
      kind: 'accounts'
      heading: string
      intro: string
      groups: { label: string; accounts: { who: string; text: string; refs: Ref[] }[] }[]
      note: string
      refs: Ref[]
    }

export type Chapter = {
  n: number
  slug: string
  title: string
  period: string
  deck: string
  lead: string[]
  blocks: Block[]
  related?: { href: string; label: string }[]
}

export const series = {
  slug: 'after-1945',
  title: 'After 1945',
  years: '1945 to 2026',
  deck: 'How Davis Islands filled in after the war: ranch houses, a golf course turned into streets, old hotels put to new uses, and the crashes and votes people still talk about.',
  href: '/stories/after-1945',
}
export const chapterHref = (c: Chapter) => `${series.href}/${c.slug}`

export const chapters: Chapter[] = [
  {
    n: 1,
    slug: 'the-island-fills-up',
    title: 'The island fills up after the war',
    period: '1945 to 1961',
    deck: 'A local company bought the unsold land in 1945. Within fifteen years most of the houses standing now were already up.',
    lead: ['ast-9527'],
    related: [
      { href: '/stories/1954-city-auction', label: 'Tampa auctions lots from an unbuilt park' },
      { href: '/stories/east-davis-boulevard', label: 'The storefronts of East Davis Boulevard' },
    ],
    blocks: [
      {
        kind: 'text',
        heading: 'A new owner in October 1945',
        paragraphs: [
          'On October 22, 1945, Crest View Realty Company bought Davis Islands, Inc. The Boston firm Stone and Webster had owned that company. The local group included W. Howard Frankland, J. H. L. French, Wallace C. Tinsley and Alfred Dana.',
          'Tinsley already co-owned the Mirasol. Dana owned the Venetian Apartments. The new owners kept Laursten G. Moore, who had worked for Davis Islands, Inc. for years.',
        ],
        refs: ['clm-after-sale', 'clm-0089', 'evt-0028', 'src-kite-1950s'],
      },
      {
        kind: 'quote',
        text: '“the new owners plan to begin construction on 100 or more new homes, ranging in price from $7500 to $15,000 or above, when materials become available.”',
        source: 'Tampa Morning Tribune, as quoted by Rodney Kite-Powell',
        refs: ['clm-after-sale', 'src-kite-1950s'],
      },
      {
        kind: 'text',
        heading: 'Houses, apartments, and a business street',
        paragraphs: [
          'More than 200 homes went up between 1946 and 1951. Eleven apartment buildings, four townhouses and two commercial buildings went up in the same stretch.',
          'Kite-Powell writes that Bay Isle, at 238 East Davis Boulevard, stood alone in the early 1950s amid sand and young palms. Buildings at 230 and 232 East Davis followed in 1950 and 1951. By 1956 East Davis had 26 business addresses, including two service stations.',
        ],
        refs: ['clm-after-boom', 'src-kite-1950s'],
      },
      { kind: 'figure', photos: ['ast-9527'] },
      {
        kind: 'text',
        heading: 'Ranch houses, not arches',
        paragraphs: [
          'The housing count reached 861 in 1956. South Davis Boulevard did not exist before the mid 1950s. Streets such as Hudson, Itasca, Ladrone, Madeira, Martinique and Rhine filled in over a few years.',
          'Most of the new houses were single-story ranch houses. The design approval process from the Davis years was gone. By 1961 about 74 percent of the buildings on the island today had been built.',
        ],
        refs: ['clm-after-boom', 'src-kite-1950s'],
      },
      {
        kind: 'text',
        heading: 'A fire station, with the year still open',
        paragraphs: [
          'Kite-Powell’s 1950s essay says Fire Station No. 17 opened in 1958, and that a hospital addition finished the same year. The landmarks catalog dates the fire station opening to April 1959. Both dates stay on the record.',
        ],
        refs: ['clm-after-station', 'cfl-after-station', 'evt-9519'],
      },
      {
        kind: 'text',
        heading: 'An air show on the island field',
        paragraphs: [
          'On July 11, 1948, Peter O. Knight Airport held Betty Skelton Day. Florida Memory keeps a silent black and white film of the day, 7 minutes and 38 seconds long.',
          'The archive description names the 740th Air Force Band, Skelton in her biplane Little Stinker, Blue Angels Bearcats, P-80 jets, and a banner plane. For the finish she tried for a 3 km speed record in a P-51 and did not get it.',
        ],
        refs: ['clm-after-skelton', 'evt-after-skelton', 'src-fm-1948'],
      },
      { kind: 'links', ids: ['vid-1948-full', 'vid-1948-excerpt'] },
      {
        kind: 'myth',
        myth: 'Flower of Tampa shows Davis Islands',
        record: 'Not confirmed',
        body: [
          'Florida Memory lists Davis Islands as a geographic subject of the 1958 film Flower of Tampa. The research checked an excerpt and saw cigar scenes, not the island.',
          'The full film still needs watching. This series does not treat Flower of Tampa as footage of Davis Islands.',
        ],
        refs: ['src-fm-flower'],
      },
      { kind: 'links', ids: ['lnk-flower'] },
    ],
  },
  {
    n: 2,
    slug: 'golf-course-to-houses',
    title: 'The golf course that became a neighborhood',
    period: '1954 to 1955',
    deck: 'The nine-hole course on the south half of the island ran through December 31, 1954. A plat for houses followed on April 29, 1955.',
    lead: [],
    related: [{ href: '/stories/after-1945/the-island-fills-up', label: 'The island fills up after the war' }],
    blocks: [
      {
        kind: 'text',
        heading: 'A course in poor shape',
        paragraphs: [
          'A. W. Tillinghast designed the nine-hole course. It covered 3,060 yards and opened on December 31, 1928.',
          'Leland Hawes, later a Tampa historian, played it in the early 1950s and recalled that it was not in good condition. Kite-Powell writes that the city owned the course by then. The 1956 court opinion says Davis Islands, Inc. still operated it.',
        ],
        refs: ['clm-9512', 'clm-after-golf-court', 'cfl-after-golf-owner', 'src-9505', 'src-burnham-1956'],
      },
      {
        kind: 'text',
        heading: 'Who ran the course',
        paragraphs: [
          'The Florida Supreme Court decided Burnham v. Davis Islands, Inc. on March 16, 1956. The opinion says Davis Islands, Inc. operated the golf course until December 31, 1954.',
          'The trial court, quoted in that opinion, found that the City of Tampa never took possession. The city treated the land as private property. Players paid a green fee.',
        ],
        refs: ['clm-after-golf-court', 'cfl-after-golf-owner', 'src-burnham-1956'],
      },
      {
        kind: 'text',
        heading: 'Land that could be sold',
        paragraphs: [
          'Tampa was in another building boom, helped by the GI Bill and home air conditioning. Kite-Powell writes that a nine-hole course was expendable next to the profit in lots.',
          'On April 29, 1955, the owners recorded a plat dividing the golf course area. The owners named in the case were Davis Islands, Inc., Byars-Thompson, Inc., and Alfred and Bernice Dana. Kite-Powell writes that hundreds of houses went up on the old fairways, greens and tees.',
          'Burnham told the court he had heard rumors of subdivision as early as 1950. Those rumors are not the closing date.',
        ],
        refs: ['clm-9512', 'clm-after-golf-court', 'evt-9510', 'src-9505', 'src-burnham-1956'],
      },
      {
        kind: 'myth',
        myth: 'The city closed the course to keep Black golfers off it',
        record: 'A theory with no supporting evidence',
        body: [
          'Kite-Powell records a second, harsher theory: that the city closed the course rather than let Black golfers play a municipal course running through a white neighborhood.',
          'He calls it just a theory with no supporting evidence. This series leaves it there.',
        ],
        refs: ['clm-after-golf-theory', 'src-9505'],
      },
      {
        kind: 'text',
        heading: 'What is left',
        paragraphs: [
          'Kite-Powell writes that the only leftover is the 19th Hole cantina, now a private home. The Country Club building lasted longer. That story is the next chapter.',
        ],
        refs: ['clm-after-19th', 'src-9505'],
      },
    ],
  },
  {
    n: 3,
    slug: 'country-club-after-the-club',
    title: 'The Country Club after the club',
    period: '1942 to 1966',
    deck: 'The 1926 clubhouse became a barracks, a nightclub, a restaurant, a ballet school, and then an empty building nobody would buy.',
    lead: ['ast-9520'],
    blocks: [
      {
        kind: 'text',
        heading: 'The building that outlasted the course',
        paragraphs: [
          'The Country Club opened in December 1926. Martin L. Hampton designed it, with a roof that slid open over the dance floor. The catalog places it at 501 Bosphorous Avenue. Old Tampa Photos also uses 455 Bosporus for later views.',
          'In 1942 Company B of the Fifth Battalion of the Florida Defense Force was housed there.',
        ],
        refs: ['clm-9511', 'src-9511'],
      },
      { kind: 'figure', photos: ['ast-9520'] },
      {
        kind: 'text',
        heading: 'Copacabana, then a restaurant, then ballet',
        paragraphs: [
          'In 1947 the building was Club Copacabana, with an eight-piece orchestra and dancing under the retractable roof. By 1948 it was the Islands Terrace Restaurant.',
          'By 1952 the Kerenoff School of Ballet was teaching ballet, tap and acrobatics there. By the early 1960s the building was known as the Davis Memorial Building. Kite-Powell’s golf essay calls that last name the Davis Municipal Building. Both names stay on the record.',
        ],
        refs: ['clm-9511', 'clm-after-club-sale', 'cfl-after-club-name', 'src-9511', 'src-9505'],
      },
      {
        kind: 'text',
        heading: 'Offered, then gone',
        paragraphs: [
          'In 1962 the owners offered to give the building to the county if the county bought the land or offered a trade. The county was not interested.',
          'In 1964 it was offered for sale as a church, youth center or restaurant. Nobody bought it. It was demolished in 1966, the same year the catalog dates the twin-span bridges. Houses stand on the site. Old Tampa Photos says the later address no longer exists.',
        ],
        refs: ['clm-after-club-sale', 'evt-9514', 'src-9511'],
      },
    ],
  },
  {
    n: 4,
    slug: 'berkeley-prep-in-a-hotel',
    title: 'Berkeley Prep in a hotel',
    period: '1961 to 1979',
    deck: 'A new prep school bought a hotel and a nightclub on Biscayne. The nightclub became the chapel. Then the building came down.',
    lead: [],
    related: [{ href: '/stories/after-1945/islands-club-at-the-palmerin', label: 'The Islands Club at the Palmerin' }],
    blocks: [
      {
        kind: 'text',
        heading: 'A school that started off the island',
        paragraphs: [
          'Berkeley Preparatory School opened in 1961. Plans in 1959 had pointed to a house at 6409 Bayshore Boulevard. Instead the school met at first in the parish house of St. Andrew’s Episcopal Church at 240 Plant Avenue.',
          'Edgar T. McCleary was the first headmaster. Tuition in 1961 was $1000 a year. The school taught grades seven through 12.',
        ],
        refs: ['clm-after-berkeley', 'src-11003'],
      },
      {
        kind: 'text',
        heading: 'The hotel on Biscayne',
        paragraphs: [
          'In 1962 the school bought the three-story Davis Islands Hotel and the adjoining Islands Club at 102 Biscayne Avenue. The former nightclub became the chapel. The former honeymoon suite became the headmaster’s office.',
          'While the campus was being fitted out, the school leased 6.5 acres at Peter O. Knight for athletic fields. The Davis Islands campus opened in 1963. Younger grades stayed at St. Andrew’s.',
        ],
        refs: ['clm-after-berkeley', 'clm-11002', 'evt-after-berkeley', 'src-11003'],
      },
      { kind: 'links', ids: ['lnk-berkeley'] },
      {
        kind: 'text',
        heading: 'Moved, then demolished',
        paragraphs: [
          'In 1978, the year McCleary retired, work started on a 33-acre campus on Kelly Road in Town and Country. That campus was dedicated in April 1979, after the school had already left Davis Islands.',
          'The Biscayne building had been Hotel Biscayne, Casa del Mirasol, and the Davis Island Hotel. It was demolished in 1979. Townhouses went up on the site.',
        ],
        refs: ['clm-after-berkeley', 'evt-after-berkeley-gone', 'src-11003', 'src-9507'],
      },
    ],
  },
  {
    n: 5,
    slug: 'islands-club-at-the-palmerin',
    title: 'The Islands Club at the Palmerin',
    period: '1964 to 1990',
    deck: 'Bernie Little bought a hotel on East Davis and turned the lounge into the island’s night spot.',
    lead: ['ast-9515'],
    related: [{ href: '/stories/two-hotel-sites', label: 'The Davis Arms Hotel and the Mirasol Hotel' }],
    blocks: [
      {
        kind: 'text',
        heading: 'A 1926 hotel with a new owner',
        paragraphs: [
          'The Palmerin opened in 1926 at 115 East Davis Boulevard on Davis Islands, a Tampa neighborhood in Hillsborough Bay. Burgert Brothers photographed the arched entrance that November. It changed hands many times. Old Tampa Photos says that by mid-century it was known as the Hudson Manor Hotel.',
          'In 1964 Tampa businessman Bernie Little bought it and renamed it the Davis Island Motor Hotel. He had owned the Davis Island Hotel on Biscayne and sold that building to Berkeley Prep.',
        ],
        refs: ['clm-after-palmerin', 'src-otp-palmerin'],
      },
      { kind: 'figure', photos: ['ast-9515'] },
      {
        kind: 'text',
        heading: 'The Rose Room becomes the Islands Club',
        paragraphs: [
          'Little also bought the Rose Room cocktail lounge and package store. That room became the Islands Club. Old Tampa Photos calls it the place to be for many partying residents in the 1970s and 1980s.',
          'The club lasted until 1989. In 1990 work began to turn the building into Hudson Manor, an assisted living facility. The Palmerin is on the National Register. The club is not the building’s present use.',
        ],
        refs: ['clm-after-palmerin', 'evt-after-palmerin', 'evt-after-club-end', 'src-otp-palmerin'],
      },
    ],
  },
  {
    n: 6,
    slug: 'venetian-and-the-second-bridge',
    title: 'The Venetian Apartments and the second bridge',
    period: '1965 to 1966',
    deck: 'The 1925 apartment house at the foot of the bridge was bought after a lawsuit and torn down for a new span.',
    lead: ['ast-9518', 'ast-9519'],
    blocks: [
      {
        kind: 'text',
        heading: 'The building at the landing',
        paragraphs: [
          'The Venetian Apartments went up in 1925 at 2 Davis Boulevard. It was a three-story building with 17 furnished apartments and steps down to the water. Drivers coming off the bridge saw it first.',
          'In 1926 apartments rented for $65 a month and up. After the bust, island apartments sat half empty. The Venetian stayed, and ownership changed several times.',
        ],
        refs: ['clm-9510', 'src-9512'],
      },
      {
        kind: 'text',
        heading: 'A lawsuit, then $190,000',
        paragraphs: [
          'Kite-Powell writes that the 1920s bridge could not keep up with 1950s traffic, so the city planned two new bridges. After a lengthy dispute and a lawsuit alleging fraud, City Council agreed to pay $190,000 for the Venetian and its land.',
          'The building was demolished in 1965 for the new eastbound span. Old Tampa Photos puts that connector at $1,750,000. The twin spans were finished in 1966.',
        ],
        refs: ['clm-after-venetian', 'clm-9510', 'clm-9514', 'evt-9512', 'evt-9514', 'src-9512', 'src-9508'],
      },
      {
        kind: 'accounts',
        heading: 'When was the first permanent bridge dedicated?',
        intro: 'The year of the 1920s bridge is still in conflict. The 1966 replacement is not.',
        groups: [
          {
            label: '1928',
            accounts: [{ who: 'Catalog clm-9514', text: 'Permanent bridge dedicated May 16, 1928.', refs: ['clm-9514', 'cfl-9501'] }],
          },
          {
            label: '1929',
            accounts: [{ who: 'Kite-Powell, Then and Now', text: 'The original Davis Islands Bridge was dedicated in 1929.', refs: ['src-9508', 'cfl-9501'] }],
          },
        ],
        note: 'This chapter does not pick a year for the first permanent bridge.',
        refs: ['cfl-9501', 'clm-9514'],
      },
      {
        kind: 'text',
        heading: 'Apartments, then a troubled tower',
        paragraphs: [
          'The 26-unit Adalia Bayfront Apartments went up near the site, not exactly where the Venetian had stood. They lasted nearly 20 years.',
          'Plans announced in 1982 called for a 10-story, 64-unit condominium. Building began in 1984. The Adalia Bayfront Condominiums opened in 1986. By 1988 most buyers had withdrawn, complaining of quality and architectural problems, and the condos were taken off the market until the problems were addressed.',
        ],
        refs: ['clm-after-venetian', 'src-9512'],
      },
    ],
  },
  {
    n: 7,
    slug: 'the-cat-man',
    title: 'The Cat Man of Seddon Channel',
    period: 'Early 1960s to 1975',
    deck: 'For more than ten years a man lived on a converted landing craft off Bayshore, with a boat full of cats.',
    lead: [],
    blocks: [
      {
        kind: 'text',
        heading: 'A boat between the hospital and Bayshore',
        paragraphs: [
          'People who were around South Tampa from the early 1960s to 1975 remember a small boat moored between Tampa General Hospital and Bayshore Boulevard. Gerhard Stiller lived aboard a modified 40-foot World War II landing craft, with up to 40 cats.',
          'Passersby sometimes saw him on a fenderless bicycle with a large front basket, going for groceries. He was private. He would talk if someone spoke first. In the early 1970s he gave one interview to the Tampa Tribune.',
        ],
        refs: ['clm-after-cat', 'clm-11005', 'src-11006'],
      },
      { kind: 'links', ids: ['lnk-cat-photo'] },
      {
        kind: 'text',
        heading: '1975',
        paragraphs: [
          'Stiller was found dead aboard in 1975. Old Tampa Photos says reports gave natural causes. The Humane Society took the cats.',
        ],
        refs: ['clm-after-cat', 'evt-after-cat', 'src-11006'],
      },
    ],
  },
  {
    n: 8,
    slug: 'wrestlers-in-the-bay',
    title: 'Four wrestlers down in the bay',
    period: 'February 20, 1975',
    deck: 'A small plane heading for Peter O. Knight came down in Hillsborough Bay. One wrestler died. Three got out.',
    lead: ['ast-9320'],
    related: [{ href: '/stories/an-airport-on-the-bay', label: 'The island airport story' }],
    blocks: [
      {
        kind: 'text',
        heading: 'Back from Miami before dawn',
        paragraphs: [
          'Before dawn on February 20, 1975, four wrestlers were flying back to Tampa from a show in Miami. Buddy Colt, whose name was Ron Read, was flying a Cessna 182. Mike McCord, later Austin Idol, sat in front. Bobby Shane, whose name was Robert Schoenberger, and Gary Hart sat in back.',
          'Idol later said he had been booked on a Delta flight. Hart told him he could save 40 or 50 dollars by taking the empty seat.',
        ],
        refs: ['clm-after-wrestlers', 'evt-after-wrestlers', 'src-idol-1975'],
      },
      {
        kind: 'text',
        heading: 'Told not to land at Tampa International',
        paragraphs: [
          'Idol’s account says Tampa International told Colt not to land there because of weather, and that Peter O. Knight was open. Colt was not familiar with the field. On the first pass he was too high. On the second pass the plane lost speed and hit the bay.',
          'Wikipedia says the plane crashed into Hillsborough Bay 200 yards short of the runway. Idol’s account says 300 yards from shore. Both figures stay here.',
        ],
        refs: ['clm-after-wrestlers', 'cfl-after-distance', 'src-idol-1975', 'src-wiki-tp'],
      },
      {
        kind: 'text',
        heading: 'Three men in the water',
        paragraphs: [
          'Colt, Hart and Idol got out. Shane did not. When the plane was raised, his body was still in the wreckage, his seat belt on.',
          'Hart swam to shore and went to a nearby house for help. Idol’s account says Hart dragged the others toward a pier. All three survivors were badly hurt. Colt never wrestled again.',
        ],
        refs: ['clm-after-wrestlers', 'src-idol-1975'],
      },
    ],
  },
  {
    n: 9,
    slug: 'plane-into-a-house',
    title: 'The plane that hit a house on East Davis',
    period: 'June 12, 2006, and January 2007',
    deck: 'A King Air missed the runway, crossed the airport edge, and hit 629 E. Davis Blvd. A television show rebuilt the house.',
    lead: [],
    related: [{ href: '/stories/f-4c-phantom-crash', label: 'The 1966 F-4C fighter jet crash on Geneva Place' }],
    blocks: [
      {
        kind: 'text',
        heading: 'An emergency landing that did not stop',
        paragraphs: [
          'On June 12, 2006, about 12:35 in the afternoon, a Beech King Air on a fruit-fly dispersal flight declared an emergency and headed for Peter O. Knight. The NTSB found that the captain came in too fast, with the gear and flaps up, and overshot runway 35.',
          'The airplane contacted a taxiway, hit a fence, trees, a car and a house, and burned. The captain, Steve Huisman, was killed. The first officer was seriously hurt. The one person in the house was not injured.',
        ],
        refs: ['clm-after-kingair', 'evt-after-kingair', 'src-ntsb-2006'],
      },
      {
        kind: 'text',
        heading: '629 E. Davis Blvd.',
        paragraphs: [
          'The house belonged to Thomas and Cynthia Tate. The Tampa Tribune later reported that their homeowners insurance had lapsed. ABC’s Extreme Makeover: Home Edition rebuilt the house. The new house was unveiled in January 2007.',
          'A memorial near the front steps names Huisman and the co-pilot. The Tribune spells the co-pilot Sean Launder. Wikipedia spells Lauder. Both spellings stay on the record.',
        ],
        refs: ['clm-after-makeover', 'cfl-after-copilot', 'evt-after-makeover', 'src-tribune-2015', 'src-wiki-tp'],
      },
      { kind: 'links', ids: ['vid-2007-makeover'] },
      {
        kind: 'text',
        heading: 'On the market in 2015',
        paragraphs: [
          'In March 2015 the rebuilt house was listed for $889,000. The Tribune described a two-story, four-bedroom house with a view of Hillsborough Bay.',
        ],
        refs: ['clm-after-makeover', 'src-tribune-2015'],
      },
      { kind: 'links', ids: ['vid-2016-iteam'] },
    ],
  },
  {
    n: 10,
    slug: 'mirasol-hotel-vote',
    title: 'City Council turns down a hotel at the Mirasol',
    period: 'January 2026',
    deck: 'After storm damage, the owners asked to turn the apartments back into a hotel. Council voted no.',
    lead: ['ast-9511'],
    related: [{ href: '/stories/two-hotel-sites', label: 'The Davis Arms Hotel and the Mirasol Hotel' }],
    blocks: [
      {
        kind: 'text',
        heading: 'A hotel that became apartments',
        paragraphs: [
          'The Mirasol was built as a hotel in the 1920s at 86 East Davis Boulevard. It was converted to apartments in 1962. The catalog says it has never been listed on the National Register or designated a city landmark.',
        ],
        refs: ['clm-9506', 'evt-9511', 'src-9509'],
      },
      {
        kind: 'text',
        heading: 'A hearing that ran past midnight',
        paragraphs: [
          'After storm damage in 2024, the owners asked to convert the building back to a boutique hotel with up to 116 rooms. Tampa Bay Report says the hearing ran nearly five and a half hours, with more than 100 speakers.',
          'Early on January 15, 2026, City Council voted 5-2 to deny the comprehensive plan amendment and rezoning. The building stayed apartments under its existing use. This account rests on one news report.',
        ],
        refs: ['clm-after-mirasol-vote', 'evt-after-mirasol', 'src-mirasol-2026'],
      },
      {
        kind: 'text',
        heading: 'What the two sides argued',
        paragraphs: [
          'Supporters said hotel income was needed to repair a damaged building. Neighbors raised traffic, noise, density, and the fear that a looser land-use category would allow more than the hotel plan shown at the hearing.',
          'Tampa Bay Report says the Planning Commission had recommended denial in August. The unit count of the apartments is not settled here: the news story says 58, and the catalog cites a county record of 59.',
        ],
        refs: ['clm-after-mirasol-vote', 'cfl-after-mirasol-units', 'src-mirasol-2026'],
      },
    ],
  },
]

export const chapterBySlug = (slug: string) => chapters.find((c) => c.slug === slug)

export function chapterRefs(c: Chapter) {
  const refs = new Set<string>()
  const photosUsed = new Set<string>(c.lead)
  const links = new Set<string>()
  for (const b of c.blocks) {
    if ('refs' in b) b.refs.forEach((r) => refs.add(r))
    if (b.kind === 'figure') b.photos.forEach((p) => photosUsed.add(p))
    if (b.kind === 'links') b.ids.forEach((id) => links.add(id))
    if (b.kind === 'accounts') b.groups.forEach((g) => g.accounts.forEach((a) => a.refs.forEach((r) => refs.add(r))))
  }
  const list = [...refs]
  return {
    claims: list.filter((r) => r.startsWith('clm-')).sort(),
    conflicts: list.filter((r) => r.startsWith('cfl-')).sort(),
    events: list.filter((r) => r.startsWith('evt-')).sort(),
    sources: list.filter((r) => r.startsWith('src-')).sort(),
    photos: [...photosUsed],
    links: [...links],
  }
}
