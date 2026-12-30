// The reader's wording of the landmark records. Research writes each landmark's story in its own
// catalog and that text is compiled as it stands; the edits here shorten it, put it in plain words,
// and leave out what the sources dispute. A disputed fact is never stated as settled: it is dropped
// from the story, and both accounts go in `notes`, shown inside View sources.
//
// Every edit names the research words it replaces. A test checks that each still matches, so a
// change in research cannot silently undo one.
import type { CatalogLandmark } from './landmark-catalog'
import type { LandmarkStory } from './landmark-stories'

type Edit = readonly [from: string, to: string]
type Copy = {
  /** Edits to the story, its key facts, its dates and its drawing notes. */
  story?: Edit[]
  /** Edits to the short summary on cards and in the list. */
  pin?: Edit[]
  era?: string
  /** Where the sources disagree. Shown inside View sources. */
  notes?: string[]
}

export const landmarkCopy: Record<string, Copy> = {
  'merry-makers-club': {
    story: [
      [
        'quickly became a fixture of Tampa\'s social calendar, hosting dances, receptions, and holiday gatherings captured repeatedly by the Burgert Brothers between 1926 and 1939.',
        'hosted dances, receptions, and holiday gatherings that the Burgert Brothers photographed between 1926 and 1939.',
      ],
      [
        'clubhouse at 124 Danube Ave, making it one of the most intact surviving links to Davis Islands\' original 1920s social life.',
        'clubhouse at 124 Danube Ave.',
      ],
    ],
  },
  'davis-islands-coliseum': {
    story: [
      ['the cavernous hall reinvented itself repeatedly.', 'the hall was put to one new use after another.'],
      ['ran a beloved roller skating rink', 'ran a roller skating rink'],
    ],
    pin: [
      [
        'opened December 15, 1925—later a movie studio, roller rink, and 36-lane bowling alley—destroyed by a massive night fire on January 26, 1967.',
        'that opened December 15, 1925. It was later a movie studio, a roller rink and a 36-lane bowling alley, and burned down on the night of January 26, 1967.',
      ],
    ],
  },
  'hotel-mirasol': {
    story: [
      ['a pioneering rooftop \'Sky Garden,\'', 'a rooftop \'Sky Garden,\''],
      [
        'Despite celebrating its centennial in 2026 as the defining silhouette of Davis Boulevard, the Mirasol—unlike its smaller neighbors the Palace of Florence, Palmerin, and Spanish Apartments—has never been listed on the National Register of Historic Places or given City of Tampa local landmark status.',
        'The Mirasol turned 100 in 2026. Its smaller neighbors the Palace of Florence, the Palmerin and the Spanish Apartments are on the National Register of Historic Places. The Mirasol is not, and it is not a City of Tampa landmark either.',
      ],
      [
        'Never listed on the NRHP or designated a City of Tampa local landmark despite 100-year stature',
        'Not on the National Register of Historic Places and not a City of Tampa landmark',
      ],
    ],
    pin: [['; still standing after a century on Davis Boulevard.', '. It still stands on Davis Boulevard.']],
  },
  'palace-of-florence': {
    story: [
      [
        'the Palace of Florence Apartments—originally called Palazzo Firenze—brought Tuscan drama to Davis Boulevard.',
        'the Palace of Florence Apartments was first called Palazzo Firenze.',
      ],
      [
        'made the 28-unit seasonal apartment hotel an immediate visual anchor along the boulevard',
        'made the 28-unit seasonal apartment hotel stand out on the boulevard',
      ],
    ],
  },
  'palmerin-hotel': {
    story: [
      ['Its stucco facade, Moorish arched entrance, and intimate scale paired visually with the taller Mirasol Hotel just up the boulevard.', 'It has a stucco facade and a Moorish arched entrance, just down the boulevard from the taller Mirasol Hotel.'],
      [
        'conventions—including the 1928 Florida Association of Osteopathic Physicians and Surgeons—and neighborhood diners at its popular restaurant.',
        'conventions (the Florida Association of Osteopathic Physicians and Surgeons met here in 1928), and neighborhood diners at its restaurant.',
      ],
      ['has been preserved through adaptive reuse as the Hudson Manor Assisted Living Facility.', 'is now the Hudson Manor Assisted Living Facility.'],
    ],
  },
  'spanish-apartments': {
    story: [
      [
        'its companion building next door—the Venetian Apartments at 2 Davis Blvd—was demolished',
        'its companion building next door, the Venetian Apartments at 2 Davis Blvd, was demolished',
      ],
      ['formed one half of the Mediterranean Revival gateway greeting motorists arriving off the Davis Islands Bridge.', 'was one of two Mediterranean Revival buildings that greeted drivers coming off the Davis Islands Bridge.'],
    ],
  },
  'davis-islands-country-club': {
    story: [
      [
        'The Florida Supreme Court, in Burnham v. Davis Islands, Inc. (1956), said Davis Islands, Inc. operated the golf course until December 31, 1954.',
        'Davis Islands, Inc. ran the golf course until December 31, 1954.',
      ],
      [' The trial court, quoted in the opinion, found that the City of Tampa never took possession and treated the land as private property. Rodney Kite-Powell writes that the city owned the course by the early 1950s. Both accounts are kept.', ''],
      ['the two-story Mediterranean Revival clubhouse at 501 Bosphorous Avenue opened in December 1926 with dining rooms, lounges, and a celebrated retractable roof', 'the two-story Mediterranean Revival clubhouse at 501 Bosphorous Avenue opened in December 1926 with dining rooms, lounges, and a retractable roof'],
      ['designed by legendary golf architect A.W. Tillinghast', 'designed by golf architect A.W. Tillinghast'],
    ],
    notes: [
      'Who owned the golf course in the early 1950s? Rodney Kite-Powell writes that the city did. The trial court quoted in Burnham v. Davis Islands, Inc. (Florida Supreme Court, 1956) found that the city never took possession and treated it as private land.',
    ],
  },
  'dp-davis-administration-building': {
    story: [
      // The library's record for the one newsreel photograph (ast-9522) has the day.
      ['Site of 1925 promotional newsreel shoots captured by the Burgert Brothers', 'The Burgert Brothers photographed a newsreel crew in front of it on April 1, 1926'],
      ['served as the on-island nerve center of Tampa\'s most audacious real estate boom.', 'was the company\'s headquarters on the island.'],
      [
        'Remarkably, the 1924–1925 building still stands on Davis Boulevard today, continuing to operate as Seaborn Day School more than a century after Davis\'s dredging crews raised the islands from Hillsborough Bay.',
        'The building still stands on Davis Boulevard and is still Seaborn Day School.',
      ],
    ],
    pin: [
      [
        'opened by March 1925—where promotional newsreels were filmed and lots were sold—still standing today as Seaborn Day School.',
        'opened by March 1925. Lots were sold and promotional newsreels were filmed here. It is now Seaborn Day School.',
      ],
    ],
  },
  'davis-islands-bridges': {
    story: [
      ['Every visitor who has ever driven onto Davis Islands has crossed this narrow neck of water off Bayshore Boulevard. ', ''],
      [
        'by Mayor D.B. McKay—more than a year and a half after Davis\'s death at sea.',
        'by Mayor D.B. McKay, more than a year and a half after Davis\'s death at sea.',
      ],
      ['Sole vehicular lifeline connecting Davis Islands and Tampa General Hospital to mainland Tampa', 'The only road to Davis Islands and Tampa General Hospital'],
    ],
  },
  'the-village-east-davis-blvd': {
    story: [
      [
        'D.P. Davis deliberately concentrated Davis Islands\' shops, restaurants, and offices along East Davis Boulevard—keeping commercial activity out of the residential interior while giving islanders a walkable village center. The corridor\'s architectural anchor, the Bay Isle Commercial Building at 238 East Davis Boulevard, broke ground',
        'D.P. Davis put the islands\' shops, restaurants, and offices along East Davis Boulevard, away from the houses but within walking distance of them. The Bay Isle Commercial Building at 238 East Davis Boulevard broke ground',
      ],
      [
        'Over the past century, East Davis Boulevard has evolved from 1920s pharmacies, grocers, and soda fountains into the neighborhood\'s beloved dining and retail strip.',
        'The street started with pharmacies, grocers, and soda fountains in the 1920s. Today it is the neighborhood\'s dining and shopping street.',
      ],
      ['Anchors 18 cataloged commercial buildings along the 200–340 blocks of East Davis Boulevard', '18 commercial buildings along the 200 to 340 blocks of East Davis Boulevard'],
      ['Cross-linked to full building-by-building Village occupancy histories at /village', 'See every building and business on the Village page'],
    ],
  },
  'marjorie-park': {
    story: [
      ['has served as Davis Islands\' civic green since the 1920s.', 'has been a public park since the 1920s.'],
      ['Over the decades, Marjorie Park grew into the island\'s recreational heart, encompassing Marjorie Park Marina,', 'The park now holds Marjorie Park Marina,'],
    ],
  },
  'roy-jenkins-pool': {
    story: [
      [
        'the Davis Islands Swimming Pool—nicknamed the \'Roman Pool\'—opened',
        'the Davis Islands Swimming Pool, nicknamed the \'Roman Pool\', opened',
      ],
      [
        'its ornate two-story bathhouse and landscaped garden stood out even among Tampa\'s 1920s municipal pools.',
        'it has an ornate two-story bathhouse and a landscaped garden.',
      ],
      ['celebrated across the South for promoting youth water safety', 'known across the South for promoting youth water safety'],
    ],
  },
  'davis-islands-garden-club': {
    story: [['remain one of Tampa\'s favorite waterfront civic venues.', 'are still used for events.']],
  },
  'davis-islands-baptist-church': {
    story: [
      [
        'For decades the congregation anchored church life on the island before merging with South Tampa Fellowship, continuing the site\'s role as an active neighborhood religious and community center.',
        'The congregation later merged with South Tampa Fellowship, and the building is still a church.',
      ],
    ],
  },
  'tampa-general-hospital': {
    story: [
      ['when the 186-bed Tampa Municipal Hospital opened', 'when Tampa Municipal Hospital opened'],
      ['D. P. Davis site deed and $1M bond', 'D. P. Davis deeds the hospital site to the City'],
      ['Opens as 186-bed Tampa Municipal Hospital', 'Opens as Tampa Municipal Hospital'],
      ['Over the ensuing century it grew into Tampa General Hospital,', 'It is now Tampa General Hospital,'],
      ['Close to, each wing stands at the height and in the shape the lidar of January 2025 gives it, between 5.3 and 42.3 m. Its windows follow the lidar and three photographs where those show them. The rest are estimated.', 'Each wing has the height and shape measured by a laser survey in January 2025, between 5.3 and 42.3 m. Its windows follow the survey and three photographs where those show them, and we drew the rest.'],
      ['The mapped wings, the City outline and the lidar do not agree at the edges, by a few meters. The walls are drawn where the lidar has them.', 'The City’s outline and the laser survey differ by a few meters at the edges. The walls are drawn where the survey has them.'],
      // The pads were measured after this line was written (helipads-2026.json, SceneBuilding.pads).
      ['Research records two helipads on the Bayshore Pavilion roof but not where on it. Their place, their markings, the windows and the rooftop plant are scene dressing.', 'The two helipads on the roof are drawn where the laser survey shows them. Their markings are drawn for looks.'],
      ['famously protected during Hurricanes Helene and Milton by its deployable AquaFence barrier and expanding with', 'which its AquaFence flood barrier protected during Hurricanes Helene and Milton. It is adding'],
    ],
    notes: [
      'Sources differ on how many beds the hospital opened with: the hospital’s own timeline says 186, the magazine Life on Davis Islands said 180 that November, and Wikipedia says 250. They also differ on the bond that paid for it: $1 million approved in March 1925, or $215,000 in 1924.',
    ],
  },
  'marjorie-park-marina': {
    story: [['this sheltered harbor off Seddon Channel has welcomed Tampa boaters for a full century.', 'this sheltered harbor opens onto Seddon Channel.']],
  },
  'davis-island-yacht-club': {
    story: [
      ['At the windswept southern tip of Davis Islands sits Tampa\'s premier sailing club. Founded', 'The club sits at the southern tip of Davis Islands. Founded'],
      [' overlooks four piers, dry-sail storage, marine hoists, and a forest of sailboat masts.', ' looks over four piers, dry-sail storage and boat hoists.'],
      [' The club\'s public pages do not publish a slip count.', ''],
      ['50 dry-storage spaces; the club does not publish a count', '50 dry-storage spaces'],
      ['About 150 wet and 50 dry, by a secondary local history. The club publishes no count.', 'About 150 wet and 50 dry, according to Old Tampa Photos'],
      ['The slip numbers come from one secondary source and are not confirmed by the club.', 'The slip numbers come from Old Tampa Photos. The club does not publish a count.'],
    ],
  },
  'seaplane-basin-dog-beach': {
    story: [
      // The airport works began in June 1934; the WPA was created in May 1935 (see below).
      ['WPA airport and seaplane basin construction begins', 'Airport and seaplane basin construction begins'],
      [
        'Originally dredged in the mid-1930s to serve seaplanes and flying boats alongside Peter O. Knight Airport, the Seaplane Basin preserves a rare piece of Tampa\'s golden age of coastal aviation.',
        'The Seaplane Basin was dredged in the mid-1930s for seaplanes and flying boats, next to Peter O. Knight Airport.',
      ],
      [
        'the sandy, fenced Dog Beach—one of the few spots in urban Tampa where dogs can swim straight into Hillsborough Bay.',
        'the sandy, fenced Dog Beach, where dogs can swim in Hillsborough Bay.',
      ],
      [
        'Research places the ramp on the west shore. The map places both courtesy piers and the ramp’s drive off Severn Avenue on the east shore, so the ramp is drawn there. The two accounts are both kept.',
        'One source puts the boat ramp on the west shore. The mapped piers and the drive off Severn Avenue are on the east shore, so the ramp is drawn there.',
      ],
    ],
    pin: [['Davis Islands\' beloved sandy Dog Beach', 'the sandy Dog Beach']],
  },
  /**
   * Work on the airport began in June 1934. The Works Progress Administration was created on
   * May 6, 1935 (Executive Order 7034), and research dates its share of the airport to 1935 to 1939
   * (clm-12025), so the start of work never names the WPA here.
   */
  'peter-o-knight-airport': {
    story: [
      ['Begun in June 1934 as a New Deal Works Progress Administration project and operating by 1936–1937,', 'Begun in June 1934,'],
      ['WPA-built municipal airport begun June 1934', 'Municipal airport begun June 1934'],
      ['WPA airport and seaplane basin construction begins', 'Airport construction begins'],
      ['Eastern and National Airlines until 1946.', 'Eastern and National Airlines.'],
      ['(Eastern and National Airlines until 1946)', '(Eastern and National Airlines)'],
      ['featured famed WPA aviation murals later preserved at Tampa International Airport.', 'had seven WPA murals about aviation, now at Tampa International Airport.'],
      ['Old administration building documented abandoned', 'Old administration building stands abandoned'],
      [
        'KTPF remains a bustling general aviation airfield with two paved runways—Runway 4/22 (3,583 × 100 ft) and Runway 18/36 (2,687 × 75 ft)—and 11 hangars and FBO facilities.',
        'it is a general aviation airfield with 11 hangars and two paved runways: Runway 4/22 (3,583 × 100 ft) and Runway 18/36 (2,687 × 75 ft).',
      ],
      [
        'Runway lengths, widths and displaced thresholds are the published figures. Older tables give 3,580 and 2,688 ft and an 8 ft elevation: the current figures are preferred and the older ones kept on file.',
        'Runway lengths, widths and displaced thresholds are the current published figures. Older tables give 3,580 and 2,688 ft and an 8 ft elevation.',
      ],
    ],
    pin: [['(4/22 and 18/36) and a storied 1938 WPA aviation heritage.', '(4/22 and 18/36).']],
    notes: [
      'Sources give 1935, 1936 and early 1937 for when the airport opened. They also differ on when Eastern and National Airlines left.',
    ],
  },
  'tampa-fire-station-17': {
    story: [
      [
        'but in 1958 the city settled on 601 E Davis Blvd. Old Tampa Photos says Fire Station No. 17 was dedicated and opened in April 1959. Rodney Kite-Powell writes that it opened in 1958. Both dates stay on the record.',
        'but in 1958 the city settled on 601 E Davis Blvd and built Fire Station No. 17 there.',
      ],
      ['Built 1958 at 601 E Davis Blvd. Opening year: 1958 in Kite-Powell, April 1959 in Old Tampa Photos', 'Built 1958 at 601 E Davis Blvd'],
      ['Before 1959 the Platt and Magnolia station', 'Until then the Platt and Magnolia station'],
    ],
    pin: [[' Old Tampa Photos dates the opening to April 1959. Kite-Powell dates it to 1958. Flooded by Hurricane Helene in 2024, with crews working from trailers while the city plans an elevated rebuild.', ' Hurricane Helene flooded it in 2024, and crews work from trailers while the city plans a higher building.']],
    era: 'Built 1958',
    notes: [
      'When did the station open? Rodney Kite-Powell writes 1958. Old Tampa Photos says it was dedicated and opened in April 1959.',
    ],
  },
  'davis-islands-park-playground': {
    story: [
      ['The date the playground and ball fields were first built has not yet been found in the sources examined.', ''],
      ['Lies on the city-owned Marjorie Park parcel (HCPA folio 1962850000)', 'On the city-owned Marjorie Park parcel'],
    ],
    era: 'City park',
  },
}

const edit = (text: string, edits: Edit[] = []) =>
  edits.reduce((t, [from, to]) => t.replace(from, () => to), text)

/** The landmark's story in the site's own words, with disputed figures left out. */
export function landmarkStory(slug: string, story: LandmarkStory): LandmarkStory {
  const edits = landmarkCopy[slug]?.story
  if (!edits) return story
  const all = (rows: string[]) => rows.map((t) => edit(t, edits).trim()).filter(Boolean)
  return {
    ...story,
    paragraphs: all(story.paragraphs),
    highlights: all(story.highlights),
    record: story.record && {
      ...story.record,
      summary: edit(story.record.summary, edits),
      facts: story.record.facts.map(([label, value]) => [label, edit(value, edits)] as [string, string]),
      // Research dates the start of the airport works "June 1934 to 1935".
      milestones: story.record.milestones.map((m) => ({
        ...m,
        date: m.date === 'June 1934 to 1935' ? 'June 1934' : m.date,
        text: edit(m.text, edits),
      })),
      cautions: all(story.record.cautions).map((t) => t.replace('scene dressing', 'drawn for looks')),
    },
  }
}
/** Where the sources for a landmark disagree, for its View sources list. */
export const landmarkNotes = (slug: string) => landmarkCopy[slug]?.notes ?? []
/** The short summary of a landmark for a card or a list. */
export const pinSummary = (l: Pick<CatalogLandmark, 'slug' | 'pin_summary'>) =>
  edit(l.pin_summary, landmarkCopy[l.slug]?.pin)
/** "1926–Present", "1925–1967 (Lost)", or plain words where no year is on record. */
export const eraLabel = (l: Pick<CatalogLandmark, 'slug' | 'era_label'>) =>
  landmarkCopy[l.slug]?.era ?? l.era_label
