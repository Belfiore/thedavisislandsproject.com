// The reader's wording of the island's dated statements, lot counts and directory counts, in the
// year panel of the 3D map. Research writes them for its own files; this says the same in plain
// sentences and adds nothing. An account that sources give differently is left out here and stays in
// "View sources". tests/village-copy.test.ts checks every entry against research's own numbers.

/** A dated statement, by claim id. Its date is printed beside it. */
export const statementText: Record<string, string> = {
  'clm-0044': 'Dredging began.',
  'clm-0049':
    'The 1924 plan showed three islands. In the 1930s, fill for the airport closed the southeast entrance of Currituck Channel and joined two of them.',
  'clm-0050': 'The temporary bridge opened. A. Y. Milam drove across first.',
  'clm-0086':
    'The permanent bridge was dedicated, after the Florida Supreme Court dissolved an injunction.',
  'clm-0088':
    'Work on the airport began in June 1934. Its administration building, of Florida Keys limestone, was finished in 1938.',
  'clm-0107':
    'The north section was filled. To the south only the outer line showed, with open water inside it.',
  'clm-0108': 'Dredging was still under way at the south end.',
  'clm-0109':
    'The outline on the 1927 plan is within about 25 m of today’s shore along most of the island. About 26 acres of today’s land lie outside it.',
  'clm-0110': 'The island on the 1927 plan was about 852 acres, canals included.',
  'clm-4213':
    'Maps of 1944 and 1947 show the whole island and its streets, with Peter O. Knight Municipal Airport and a seaplane basin at the south end.',
  'clm-4242':
    'About 115 buildings stood on the island: 92 homes, 11 apartment buildings, 2 hotels and 10 commercial and public buildings.',
  'clm-4244':
    'The island had 175 homes, 15 apartment and hotel buildings and 13 commercial and public buildings. Of the homes, 74 were added after 1936.',
  'clm-9314':
    'The Davis Islands Yacht Basin beside Marjorie Park was being dredged and walled by the fall of 1926. Boats were tied up at the Municipal Yacht Basin docks by October 12, 1927.',
  'clm-9332':
    'The seawall around the islands was begun by March 1925, and most of the north and west shores had one by 1928. People walked along it and watched speedboat races from it.',
  'clm-9512':
    'The nine-hole Davis Islands Golf Course, designed by A.W. Tillinghast, was begun in late January 1927 and opened on December 31, 1928. It was 3,060 yards long, and its second hole crossed the Grand Canal.',
  'clm-9514':
    'A wooden bridge from De Leon Street opened on November 8, 1924. The permanent bridge was dedicated on May 16, 1928 by Mayor D.B. McKay, and two parallel bridges replaced it in 1966.',
  'clm-9915':
    'The islands were filled roughly from north to south. The Hyde Park and Bay Circle sections at the north end came first, in November 1924, and dredging finished in late 1927.',
  'clm-9922':
    'Cars first reached the islands by a wooden bridge from De Leon Street, opened on November 8, 1924. A concrete bridge, which cost about $200,000, replaced it in May 1928.',
  'clm-9926':
    'Davis Islands, Inc. finished the improvements it had promised on the islands, at a cost of about $9,000,000. Existing lot sales had brought in only a third of that.',
}

/** Where a count of built lots and another count differ, by conflict id. */
export const lotConflictText: Record<string, string> = {
  'cfl-5201':
    'Rodney Kite-Powell counted 203 structures in the 1941 city directory. The photograph shows at least 286 lots with a building.',
  'cfl-5202':
    'Another count gives 861 homes in 1956, well below the 1,311 lots read as built here. The true number is probably between about 1,100 and 1,300.',
  'cfl-7201':
    'The count falls from 1,870 lots in 1976 to 1,830 in 1982. That is more likely a difference in how the photographs were read than a fall in buildings.',
}

/** "about 101 homes (101 homeowners listed)" reads "about 101 homes". */
export const directoryCount = (count: string) =>
  count
    .replace(/ \([^)]*\)$/, '')
    .replace(' in directory', '')
    .replace(/^housing inventory (\d+)$/, '$1 homes')

/** "23 March 1957" reads "March 23, 1957". Other dates are left as they are. */
export const usDate = (text: string) => text.replace(/^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/, '$2 $1, $3')
/** A source's title, with a comma where research joins two parts with a dash. */
export const plainTitle = (text: string) => text.replace(/\s*\u2014\s*/g, ', ')

const tide = 'Its shore is roughly the high-water line, or the seawall where there was one.'
/** How each outline was drawn, by feature id. The full working is in the geography research files. */
export const outlineMethod: Record<string, string> = {
  'land-1879':
    'The islands were traced from the land and marsh color on the 1879 Coast Survey chart, which was surveyed from 1874. The chart does not say what tide its shore was drawn at.',
  'land-1921':
    'The islands were traced from the land and marsh color on the 1921 USGS map, which was surveyed from 1912. The map does not say what tide its shore was drawn at.',
  'land-1942': `The land was traced from a map printed in 1944, which was drawn from aerial photographs of 1942. By the accuracy standard for the map, nine in ten of its clear points are within 16.1 m of their true place. ${tide}`,
  'land-1954': `The land was traced from the 1956 USGS map, which was drawn partly from aerial photographs of 1954. By the accuracy standard for the map, nine in ten of its clear points are within 12.2 m of their true place. ${tide}`,
  'land-1969': `The land was traced from the 1956 USGS map as revised from aerial photographs in 1969. By the accuracy standard for the map, nine in ten of its clear points are within 12.2 m of their true place. ${tide}`,
  'land-1981': `The land was traced from the 1956 USGS map as revised from aerial photographs in 1981. By the accuracy standard for the map, nine in ten of its clear points are within 12.2 m of their true place. ${tide}`,
  'land-1995': `The land was traced from the 1995 USGS map, which was drawn from images taken in 1995. By the accuracy standard for the map, nine in ten of its clear points are within 12.2 m of their true place. ${tide}`,
  'land-2026': 'The shoreline is the OpenStreetMap coastline, traced from recent aerial images. It is not a survey.',
  'inferred-1928':
    'The outline is the 1942 one without the parts that reach more than 25 m beyond the 1927 plan. Those parts are taken to be the land made later for the airport.',
  'plan-1927':
    'The dashed line was traced from a small copy of the 1927 map and fitted to today’s shore. A plan is not proof of what had been made.',
}
