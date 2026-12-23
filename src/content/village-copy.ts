// The reader's wording of the Village record. Research writes its summaries, notes and dated changes
// for its own files ("on record from", "not yet on record", "Shell service station recalled on the
// lot"); this says the same in plain sentences and leaves out what is not known instead of announcing
// it. Nothing here adds a fact: every date and name is in research's own text, and the sources behind
// each summary stay the ones research lists (village.ts).
// tests/village-copy.test.ts checks that each entry still names a record and gives no new number.

/** The opening paragraph of each building, by building id. */
export const summaryText: Record<string, string> = {
  'bld-0005':
    'The Bay Isle Building was begun in August 1925 and ready for tenants in April 1926. The National Register form credits Martin L. Hampton with the design, with Franklin O. Adams Jr. supervising it and Grayburn H. Cooper as contractor. Another account names M. Leo Elliott as the architect. It was made for trade, with six shops on the ground floor and offices above. A real estate office and a valet were here in 1926, Stone & Webster had offices here by 1928, and a dry cleaner was photographed here about 1973. Since 2007 it has mostly held restaurants, from Chez Bryce and Fountain Square to Island Bistro.',
  'bld-0018':
    'The county estimates that this office building went up in 1952. The lot was empty in an aerial photograph of 1938 to 1939. A permit to renovate the interior was issued in January 2024.',
  'bld-0019':
    'The county estimates that this building went up in 1959. Since 2005 it has housed one bank after another: The Palm Bank from July 2005, C1 Bank from May 2012 and Bank OZK from July 2016. Bank OZK is still here in 2026.',
  'bld-0020':
    'The county estimates that this storefront went up in 1954. Two Mexican restaurants have made it a neighborhood place to eat: Estela’s, here by December 1996, and Margaritas, here by December 2010 and still open in 2026.',
  'bld-0021':
    'The county estimates that this storefront went up in 1951. A company called Vin-De Inc was listed at the address in June 1973. Thai Island is reported to have opened in October 2003 and is still here in December 2026.',
  'bld-0022':
    'The county estimates that this office building went up in 1959. The one name we have for it is Service Associates Inc, a company formed in December 1969 that used this address and 205½ East Davis.',
  'bld-0023':
    'The county estimates that this storefront went up in 1951. Residents remember a drugstore called Zudar’s at 214 and an Italian restaurant, Tino’s. Rick’s Italian Cafe was there from January 2004 to February 2014. DI Coffee Bar, reported to have opened in 2014 or 2015, is there in 2026. At 216, a dry cleaner was photographed in May 2018.',
  'bld-0024':
    'The county estimates that this storefront went up in 1953. Plum Tree, a restaurant, was here by February 2015 and is still here in 2026. County records also name a salon at this address, Badar’s Hair & Nail.',
  'bld-0025':
    'The county estimates that this storefront went up in 1966. 220 East, a restaurant, is reported to have opened about 2000 and is still here in 2026. The other address, 218, has turned over more often: Soobak by 2010, Tasty Roots by 2016, Amuni in 2018, Uncle Giuseppe’s in 2019 and Oggi Pizzeria & Market, last seen in May 2021.',
  'bld-0026':
    'The county estimates that this row of shops went up in 1953. The earliest shop we know of is Davis Island Hardware, reported at 221 from 1954 to 1969. A second hardware store, Davis Island Sentry Hardware, is reported at 241 from 1978 to 2004. In 2008 the canopy was taken down and replaced, with new storefronts. The businesses we know of here in 2026 are all places to eat: Grecian Island Restaurant, Farrell’s on the Island, Islands Pizza and Spartaco’s Kitchen.',
  'bld-0027':
    'The county estimates that this office building went up in 1960. A professional office was here from 1970 to 1973, and Miyako South, a Japanese restaurant, was here by March 1972.',
  'bld-0028':
    'This has been the Davis Islands Pharmacy as far back as we can trace. The store is reported to have opened in 1949, and the county estimates that the building went up in 1950. The pharmacy also held a post office counter, seen between September 2015 and April 2022. It is still here in December 2026.',
  'bld-0029':
    'The county estimates that this storefront went up in 1958. Crafts Galore, a company, was listed here in March 1973. Yeoman’s Road Pub dates from December 1987 and closed in February 2015. Iron Mike’s Pub & Grill was here briefly after it. Oggi Italian, reported to have opened in March 2016, is still here in December 2026.',
  'bld-0030':
    'This lot sold fuel before the present building stood on it. A Phillips 66 station is remembered from the mid-1950s, and a Standard station photographed about 1965 is thought to have been here. The county estimates that today’s convenience store and gas station went up in 1995. It was the Handy Neighborhood Store, with Citgo gas, in April 2014, and Duckweed Urban Grocery from February 2023 until at least July 2024.',
  'bld-0031':
    'One local history account has this building going up in 1955 as the Davis Island Supermarket, known as Pete’s. The county’s estimate is 1956. The grocery is reported to have closed in 2002, and the building was then split into five retail spaces. Since then it has mostly held places to eat and drink: Pink Flamingo Cafe from 2003, Subway by 2009, and The Anchor Bar and Molly Malone’s Irish Pub, both still here in 2026.',
  'bld-0032':
    'A Shell service station is remembered on this lot in the early 1970s, in an earlier building. The county estimates that the present convenience store went up in 1996. A 7-Eleven was photographed here in November 2007, and county records still use that name.',
  'bld-0033':
    'Ellis National Bank of Davis Islands opened at this address on May 15, 1975. The county dates the present building to 1981, so the first bank may have used an earlier or temporary one. It stayed a bank for 46 years under changing names: NCNB from 1984, NationsBank from 1995 and Bank of America from 1999, until that branch closed in June 2021. The property was sold in January 2022 and has since become a private place for recreation, with pickleball courts and a gym.',
  'bld-0034':
    'The county estimates that this service building went up in 1953. A permit in April 2025 covered an interior remodel, and Kiki’s Treats was here by February 2026.',
}

/** The note inside a business's card, by occupancy id. */
export const noteText: Record<string, string> = {
  'occ-0001': 'Known from the sign over the left arcade on Davis Boulevard, photographed on February 28, 1952.',
  'occ-0002':
    'The National Register form says the firm set up its development offices here after taking over the islands’ development, a deal announced on August 2, 1926.',
  'occ-0006':
    'One local history account gives 1949 as the opening. A company of that name was registered at this address on December 26, 1950.',
  'occ-0007': 'Sources disagree on whether this was a law office or an accounting office.',
  'occ-0022': 'The first date is when the company was registered at Unit A.',
  'occ-0028':
    'Two accounts agree on October 2003: the trademark record, and a University of Tampa profile. The company was registered on June 30, 2003.',
  'occ-0040': 'The first date is when the company was registered at 223. The restaurant itself was seen here from 2004.',
  'occ-0042':
    'The restaurant says it has been here since 2012, and a company was registered at 235 on September 25 of that year. A guide from December 2010 already lists a pizza restaurant by this name.',
  'occ-0043':
    'The first date is when the company was registered. A permit of November 2014 changed the space at 241 from office to cafe.',
  'occ-0052':
    'The first date is when a company was registered at 233. That company was dissolved on September 21, 2005, and the pizzeria was still trading in 2010 and 2011, so another company probably ran it later.',
  'occ-0054': 'The county’s property record still named a 7-Eleven here in December 2026.',
  'occ-0055':
    'The branch seems to have closed for repairs after the 2024 hurricanes: a storm damage permit was issued in 2025, and it posted a “grand reopening” in December 2025.',
  'occ-0060':
    'A company named Yeoman’s Road was registered at 236 on December 22, 1987, and a listing shows the pub there in February 2001.',
  'occ-0068': 'The courts and gym came some time between the bank branch closing on June 29, 2021 and December 2025.',
  'occ-0074': 'Listing sites place it at 233.',
  'occ-0087': 'The dates come from a business listing site. They fit between Yeoman’s Road Pub and Oggi.',
  'occ-0088': 'A resident remembers it at the street window that later became Buchette.',
  'occ-0089': 'We place it on this lot because it stood next to 304 in a photograph of about 1965.',
  'occ-0090': 'A resident remembers it from the early 1970s, in an earlier building.',
  'occ-0092': 'Known from delivery listings.',
  'occ-0093': 'A resident remembers it where the Handy store later stood.',
  'occ-0094':
    'A resident remembers it as the first of four businesses in this space, before Tino’s, Rick’s and DI Coffee Bar.',
  'occ-0095': 'A resident remembers it between Zudar’s and Rick’s in this space.',
}

/** Dated changes, sales and storms whose research text is a working note, by that text. */
export const changeText: Record<string, string> = {
  'Service station on the lot (Phillips 66 recalled mid-1950s; Standard photographed about 1965); replaced by the 1995 store':
    'A service station stood on the lot. A resident remembers a Phillips 66 in the mid-1950s, and a Standard station was photographed about 1965. The present store replaced it in 1995.',
  'Shell service station recalled on the lot; replaced by the 1996 7-Eleven':
    'A resident remembers a Shell service station on the lot. The 7-Eleven replaced it in 1996.',
  'Bay Circle Section sale (13 or 14 October; cfl-0009)': 'Bay Circle Section sale, on October 13 or 14',
  'Distressed resale offers after the bust': 'Owners try to resell their lots after the bust',
  'Hurricane Milton (wind, rain and negative surge)': 'Hurricane Milton brings wind and rain and draws the bay down',
  'Open ground, no building': 'The lot was empty.',
  'Bay Isle Building standing': 'The Bay Isle Building seen from the air.',
}
/**
 * A change in plain words. "Roof median 6.4 m above ground" is a survey's reading of the roof, and a
 * storm's year is printed beside it, so "Hurricane Donna (1960)" reads "Hurricane Donna".
 */
export const plainChange = (text: string) =>
  changeText[text] ??
  text
    .replace(/^Roof median ([\d.]+) m above ground$/, 'Roof measured at $1 m above the ground')
    .replace(/^((?:Hurricane|Tropical Storm) \w+) \(\d{4}\)$/, '$1')

/** A business name without research's remark on it: "Tino's Italian restaurant (as recalled)". */
export const plainName = (name: string) =>
  name.replace(/ \([^)]*(?:recalled|unknown|not given|not fully read|delivery listing)[^)]*\)$/, '')
/** Other names a business went by, without the remark on where each was read. A doubtful one is left out. */
export const plainNames = (names: string[]) => [
  ...new Set(names.filter((n) => !/\((?:possible|as recalled)/.test(n)).map((n) => n.replace(/ \([^)]*\)$/, ''))),
]

/**
 * A picture's caption without the review notes research keeps in it. An aerial's caption is a reading
 * of one lot, so an empty lot "looks" empty and one that could not be read is only named.
 */
export const plainCaption = (text: string) =>
  text
    .replace(/: Bay Isle Building in frame .*$/, ': the Bay Isle Building is in the picture')
    .replace(/: lot open, no building \(lot model.*\)$/, ': the lot looks empty')
    .replace(/: building present \(lot model.*\)$/, ': a building can be seen on the lot')
    .replace(/: lot status unclear \(lot model.*\)$/, ' of the lot')
    .replace(/ \((?:uncertain|probable) identification\)$/, '. We think it was taken here.')
    .replace(/ \(identified here as the Bay Isle Building, [^)]*\)$/, ' We take this to be the Bay Isle Building.')
    .replace(' Location assumed from the article.', ' The location is taken from an article.')
    .replace(' Sign not legible at review size.', '')
    .replace(' Upload folder 2022-11.', '')
    .replace(' (person not identified here)', '')
    // The date line beside it already says so.
    .replace(/ Undated\.$/, '')
    .replace(dayFirst, '$2 $1, $3')
const dayFirst =
  /\b(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})\b/g
/** "28 February 1952" reads "February 28, 1952", as every other date on the site does. */
export const plainDate = (text: string) => text.replace(dayFirst, '$2 $1, $3')
