// A landmark's research photographs as the record drawer and the gallery show them. Shared by the
// landmark drawer and the event drawer (an event at a landmark shows the landmark's photographs).
import type { StoryPhoto } from '@/content/landmark-stories'
import type { GalleryItem } from '@/components/gallery/types'
import { present } from '@/content/records'

const repository = (m: StoryPhoto) =>
  /hcplc/.test(m.source_url)
    ? 'the library'
    : /wikimedia/.test(m.source_url)
      ? 'Wikimedia Commons'
      : /usf\.edu/.test(m.source_url)
        ? 'USF Libraries'
        : 'the archive'

/**
 * Research writes full dates day first ("11 February 2023"); the rest of the site writes them month
 * first. Only that exact form is turned around, so a month, a year or "c. 1926" keeps its precision.
 */
export const monthFirst = (date: string) =>
  date.replace(
    /^(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (\d{4})$/,
    '$2 $1, $3',
  )

/** A date of our own reading inside a sentence: "about 1966", "before June 1965", "in the 1960s". */
export const looselyDated = (date: string) =>
  (/^\d/.test(date) ? 'in the ' : '') + date.replace(/^[AB]/, (c) => c.toLowerCase())

/** A research photograph as the sidebar and the gallery show it. Nothing is reworded. */
export const asItem = (m: StoryPhoto): GalleryItem => ({
  id: m.asset_id,
  src: m.image_url,
  thumb: m.thumb_url,
  alt: `${m.caption} (${monthFirst(m.date)})`,
  date: monthFirst(m.date),
  note: m.date_note,
  year: m.year,
  title: m.caption,
  creator: m.creator,
  credit: m.credit_line,
  rights: m.licence.name,
  rightsHref: m.licence.href || undefined,
  source: m.source_url,
  sourceLabel: `See the original at ${repository(m)}`,
})

/**
 * Which photograph leads. Today, the one research chose. In an earlier year on the map, the last
 * one taken by that year, or the earliest if none was, so the picture is as near the map as the
 * record allows. Browsing the photographs never moves the map's year.
 */
export function leadOf(media: StoryPhoto[], chosen: string | null, year?: number) {
  if (!media.length) return -1
  const research = Math.max(
    0,
    media.findIndex((m) => m.asset_id === chosen),
  )
  if (year === undefined || year >= present) return research
  let best = 0
  media.forEach((m, i) => m.year <= year && (best = i))
  return best
}
