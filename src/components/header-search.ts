// What the header's search finds in the catalog: places, early businesses, Island Stories and the
// chapters of their series, the island timeline's cards and the archive's photographs.
//
// It reads the records, the photographs, the stories, the three series, the evidence and the
// timeline index, and what those read in turn: about 440 kB of script as built, 100 kB gzipped.
// The header is on every page, so it must never import this file. It fetches it when Search is
// first pointed at, focused, pressed or opened (header.tsx). The layout runs it on the server for
// the list an open search shows before anything is typed, and hands that list to the header.
//
// A result holds only what the header prints for it, as plain values, so that list can cross from
// the server to the browser.
import { findPlaces, mapUrl, photos } from '@/content/records'
import { collection, photoDate } from '@/content/photographs'
import { stories } from '@/content/stories'
import { chapterHref, chapters, series } from '@/content/creation'
import { chapterHref as interwarHref, chapters as interwarChapters, series as interwar } from '@/content/interwar'
import { chapterHref as afterHref, chapters as afterChapters, series as afterSeries } from '@/content/after-1945'
import { building, occupancies } from '@/content/evidence'
import { cardsInYear, dateOf, timelineHref, timelineIndex } from '@/content/timeline-index'

/** The catalog's results for one search, each group in the order the header lists it. */
export type Found = {
  places: { href: string; name: string; address: string }[]
  businesses: { id: string; name: string; where: string }[]
  stories: { slug: string; title: string }[]
  series: { href: string; title: string }[]
  moments: { slug: string; href: string; title: string; date: string }[]
  prints: { id: number; title: string; date: string }[]
}

// The island timeline's cards, each searchable by its title, its sentences, its date as the
// timeline prints it, and every year it covers: the years whose Explore panel lists it under "This
// year on the timeline".
const timelineMoments = timelineIndex.map((entry) => {
  const years: string[] = []
  const last = Number((entry.end ?? entry.start).slice(0, 4))
  for (let year = Number(entry.start.slice(0, 4)); year <= last; year++)
    if (cardsInYear(year).includes(entry)) years.push(String(year))
  const fields = [entry.title, entry.summary, dateOf(entry), ...years]
  return { entry, fields: fields.map((text) => text.toLowerCase()) }
})

/** Everything in the catalog that answers what is typed in the search box, exactly as typed. */
export function searchCatalog(term: string): Found {
  const matches = findPlaces(term)
  const businesses = term.trim()
    ? occupancies.filter((o) =>
        [o.name, o.businessId, o.id].some((text) =>
          text.toLowerCase().includes(term.trim().toLowerCase()),
        ),
      )
    : []
  const needle = term.toLowerCase().replace(/[.\s]/g, '')
  const reads = stories.filter((s) =>
    (s.title + ' ' + s.topic + ' ' + s.deck)
      .toLowerCase()
      .replace(/[.\s]/g, '')
      .includes(needle),
  )
  const seriesReads = term.trim()
    ? [
        { href: series.href, title: series.title + ', ' + series.years, hay: series.title + ' ' + series.deck },
        ...chapters.map((c) => ({ href: chapterHref(c), title: c.title, hay: series.title + ' ' + c.title + ' ' + c.deck })),
        { href: interwar.href, title: interwar.title + ', ' + interwar.years, hay: interwar.title + ' ' + interwar.deck },
        ...interwarChapters.map((c) => ({
          href: interwarHref(c),
          title: c.title,
          hay: interwar.title + ' ' + c.title + ' ' + c.deck,
        })),
        { href: afterSeries.href, title: afterSeries.title + ', ' + afterSeries.years, hay: afterSeries.title + ' ' + afterSeries.deck },
        ...afterChapters.map((c) => ({
          href: afterHref(c),
          title: c.title,
          hay: afterSeries.title + ' ' + c.title + ' ' + c.deck,
        })),
      ].filter((s) => s.hay.toLowerCase().replace(/[.\s]/g, '').includes(needle))
    : []
  const prints = term.trim()
    ? collection.filter((p) =>
        (photos[p.id].join(' ') + ' ' + p.collection + ' ' + p.print + ' ' + p.negative)
          .toLowerCase()
          .includes(term.trim().toLowerCase()),
      )
    : []
  // The whole query, never its single words: "No such place" must not find the card "A jet falls
  // on Geneva Place".
  const query = term.trim().toLowerCase()
  const moments = query
    ? timelineMoments
        .filter((m) => m.fields.some((text) => text.includes(query)))
        .map((m) => m.entry)
    : []
  return {
    places: matches.map((p) => ({ href: mapUrl(p), name: p.name, address: p.address })),
    businesses: businesses.map((o) => ({
      id: o.id,
      name: o.name,
      where: o.address?.split(';')[0].split(' / ')[0] ?? building(o.buildingId).name.split(',')[0],
    })),
    stories: reads.map((s) => ({ slug: s.slug, title: s.title })),
    series: seriesReads.map((s) => ({ href: s.href, title: s.title })),
    moments: moments.map((e) => ({ slug: e.slug, href: timelineHref(e.slug), title: e.title, date: dateOf(e) })),
    prints: prints.map(({ id }) => ({ id, title: photos[id][0], date: photoDate(id) })),
  }
}
