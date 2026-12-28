// Server only.
// The home page's pointer to /timeline: the timeline's six eras as a row of photographs, each with
// its years and a link to that era. The photographs and their credits come from the compiled
// timeline (src/content/timeline.ts). The cover illustration is not reused here. Each photograph
// waits until its tile is near the window and says so if it fails (home-timeline-photo.tsx).
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { TilePhoto } from './home-timeline-photo'
import {
  milestoneBySlug,
  milestones,
  timelineEras,
  type EraKey,
  type MilestonePhoto,
} from '@/content/timeline'

/**
 * The card whose photograph stands for each era, shown whole with its full credit. The storms era
 * has no cleared photograph yet, so its mat says so, as does that of any era whose card loses its
 * photograph.
 */
const eraCards: Record<EraKey, string | null> = {
  before: '1874-two-islands',
  making: '1924-10-06-dredges-start',
  bust: '1926-06-boom-ends',
  filling: '1945-10-22-new-owners',
  settled: '1967-01-26-coliseum-burns',
  storms: null,
}

/**
 * A tile is about 200 px wide, so it takes a smaller file of the same picture than the card does:
 * the library's IIIF service at 400 px wide, or Wikimedia's 500 px thumbnail (Wikimedia serves only
 * its standard widths). The site's own files are small already and keep their address. The size
 * given is the smaller file's, in the same proportions.
 */
function tileImage(photo: MilestonePhoto) {
  const scaled = (src: string, width: number) =>
    photo.width > width
      ? { src, width, height: Math.round((photo.height * width) / photo.width) }
      : { src: photo.src, width: photo.width, height: photo.height }
  const iiif = photo.src.match(
    /^(https:\/\/digitalcollections\.hcplc\.org\/iiif\/2\/[^/]+)\/full\/[^/]+\/0\/default\.jpg$/,
  )
  if (iiif) return scaled(iiif[1] + '/full/400,/0/default.jpg', 400)
  const thumb = photo.src.match(
    /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/)\d+px-([^/]+)$/,
  )
  if (thumb) return scaled(thumb[1] + '500px-' + thumb[2], 500)
  return { src: photo.src, width: photo.width, height: photo.height }
}

/**
 * True when the photograph's catalogued year falls outside the era its tile names, as the 1874
 * card's print (received in December 1924, taken before the dredging) does for "To 1923". Its tile
 * then shows the card's caption, which says when the picture was taken.
 */
function outsideEra(photo: MilestonePhoto, era: { start: string | null; end: string | null }) {
  const year = Number(photo.credit.date.match(/\b(1[89]\d\d|20\d\d)\b/)?.[1])
  if (!year) return false
  const first = era.start ? Number(era.start.slice(0, 4)) : -Infinity
  // The end is exclusive: an era ending "1924" has 1923 as its last year, one ending "1926-06" 1926.
  const last = era.end ? Number(era.end.slice(0, 4)) - (era.end.length === 4 ? 1 : 0) : Infinity
  return year < first || year > last
}

export function HomeTimeline() {
  return (
    <section className="wrap featured homeTimeline" aria-labelledby="home-timeline">
      <div className="sectionHead">
        <h2 id="home-timeline">{`Davis Islands in ${milestones.length} moments`}</h2>
        {/* No prefetch from these links: the section sits near the top of the homepage, and
            prefetching the timeline also fetches its first photograph, about 200 kB that every
            visit would pay for while the homepage is still loading. The header link does the same. */}
        <Link href="/timeline" prefetch={false}>
          Open the timeline <ArrowRight size={18} />
        </Link>
      </div>
      <ol className="homeTimelineEras">
        {timelineEras.map((era) => {
          const card = eraCards[era.key]
          const photo = (card && milestoneBySlug(card)?.photo) || null
          const image = photo && tileImage(photo)
          return (
            <li key={era.key} className={photo ? undefined : 'homeTimelineType'} data-era={era.key}>
              <Link className="homeTimelineLink" href={'/timeline#era-' + era.key} prefetch={false}>
                <span className="homeTimelineTitle">{era.title}</span>{' '}
                <span className="homeTimelineSpan">{era.span}</span>
              </Link>
              {photo && image && (
                <>
                  <TilePhoto
                    src={image.src}
                    width={image.width}
                    height={image.height}
                    alt={photo.alt}
                  />
                  <div>
                    {outsideEra(photo, era) && (
                      <p className="homeTimelineCredit homeTimelineCaption">{photo.caption}</p>
                    )}
                    <Credit photo={photo} />
                  </div>
                </>
              )}
              {!photo && <p className="homeTimelineBlank">No cleared photograph yet</p>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}

/**
 * "{creator}, {date}. {repository}. {licence}". A Creative Commons licence also names the work,
 * linked to its record, and links the licence. A date catalogued as "About 1967" reads "about 1967"
 * after the comma.
 */
function Credit({ photo: { credit } }: { photo: MilestonePhoto }) {
  const date = credit.date.replace(/^(About|Circa) /, (word) => word.toLowerCase())
  return (
    <p className="homeTimelineCredit">
      {credit.title && (
        <>
          <a href={credit.pageUrl} target="_blank" rel="noreferrer">
            {credit.title}
          </a>
          .{' '}
        </>
      )}
      {credit.creator}, {date}. {credit.repository}.{' '}
      {credit.licenceUrl ? (
        <a href={credit.licenceUrl} target="_blank" rel="license noreferrer">
          {credit.licence}
        </a>
      ) : (
        credit.licence
      )}
    </p>
  )
}
