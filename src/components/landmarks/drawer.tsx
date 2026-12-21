'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Check, Clock, Feather, Link2, MapPin, Navigation } from 'lucide-react'
import {
  exploreHref,
  isLost,
  landmarkBySlug,
  placeOf,
  statusLabel,
  type CatalogLandmark,
} from '@/content/landmark-catalog'
import { loadStory, type LandmarkStory, type StoryPhoto } from '@/content/landmark-stories'
import { present } from '@/content/records'
import { standingYear } from '@/content/island-state'
import { useLocalEdition } from '@/community/client'
import { PhotoCollection } from '@/components/gallery/collection'
import type { GalleryItem } from '@/components/gallery/types'
import { StatusDot } from './parts'
import { OldTampaPhotos } from '@/components/old-tampa-photos'
import { SheetBar, useScrolledPast } from '@/components/sheet-bar'
import { ResizeHandle, usePanelWidth, useWide } from './resize'
import { MemoriesPanel } from '@/components/resident-stories/memories-panel'
import type { MemoryGroup } from '@/resident-stories/types'

/** The panel beside the map or the page, full screen, or on its way back from full screen. */
type View = 'side' | 'full' | 'shrinking'
const motion = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** The address of a landmark, full screen when it is shown so. */
export const shareHref = (slug: string, full: boolean) => exploreHref(slug) + (full ? '&view=full' : '')


const precisionWords: Record<string, string> = {
  parcel_centroid: 'the centre of today’s parcel',
  block_approximate:
    'the block, approximately: the building is gone and its parcel lines have changed',
  basin_centroid: 'the middle of the basin',
  bridge_midpoint: 'the middle of the bridge',
  osm_feature_centroid: 'the middle of the mapped park',
  faa_arp: 'the FAA’s airport reference point',
}
/** Research's categories, in words a visitor would use. */
const kinds: Record<string, string> = {
  social_nightlife: 'Social club',
  lost_landmark: 'Lost landmark',
  historic_hotel_apartments: 'Historic building',
  gateway_bridge: 'Bridge and gateway',
  commercial_village: 'Shops and main street',
  park_recreation: 'Park and recreation',
  civic_hospital: 'Civic and community',
  marina_waterfront: 'Waterfront',
  aviation: 'Aviation',
}
const distance = (m: number) =>
  m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`
const miles = (mi: number) => `${mi < 0.1 ? mi.toFixed(2) : mi.toFixed(1)} mi`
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

/** A research photograph as the sidebar and the gallery show it. Nothing is reworded. */
export const asItem = (m: StoryPhoto): GalleryItem => ({
  id: m.asset_id,
  src: m.image_url,
  thumb: m.thumb_url,
  alt: `${m.caption} (${monthFirst(m.date)})`,
  date: monthFirst(m.date),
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

/**
 * The story of one landmark, shared by the home page and /explore. Its order is a reader's, not a
 * database's: what and where it is, its photographs, a short introduction, the facts people
 * remember, its dates, the places round it, and only then the measurements, the notes on how the
 * map draws it and the sources. On a wide screen it is a side sheet that leaves the map or the
 * page beside it usable; on a phone it is a sheet from the bottom with a handle.
 */
export default function StoryDrawer({
  slug,
  where,
  year,
  close,
  select,
  seeYear,
  openPlace,
  memories,
}: {
  slug: string
  /** `home`: a sheet over the page. `explore`: the panel beside the 3D map. */
  where: 'home' | 'explore'
  /** The year the map shows, on /explore. */
  year?: number
  close: () => void
  /** Opens another landmark in the same drawer. */
  select: (slug: string) => void
  /** On /explore: moves the year slider, keeping the landmark open. */
  seeYear?: (year: number) => void
  /** On /explore: opens the site's own place record on the map. */
  openPlace?: (slug: string) => void
  /** Published resident stories about this landmark, when Resident Stories is on. */
  memories?: MemoryGroup
}) {
  // Only a landmark with a stable id can collect stories. Others keep the general invitation.
  if (memories && !memories.refs.length) memories = undefined
  const l = landmarkBySlug(slug)
  const local = useLocalEdition()
  const [story, setStory] = useState<LandmarkStory>()
  const [failed, setFailed] = useState(false)
  const [copied, setCopied] = useState<'done' | 'failed'>()
  const [expanded, setExpanded] = useState(false)
  // `?view=full` on /explore opens the story full screen.
  const [view, setView] = useState<View>(() =>
    where === 'explore' && new URLSearchParams(location.search).get('view') === 'full' ? 'full' : 'side',
  )
  const full = view === 'full'
  const heading = useRef<HTMLHeadingElement>(null)
  const sheet = useRef<HTMLElement>(null)
  const scrolled = useScrolledPast(heading, slug)
  const wide = useWide()
  // The element whose width the reader sees: the sidebar round the drawer on /explore, the sheet itself at home.
  const sized = useCallback(() => (where === 'explore' ? sheet.current?.parentElement : sheet.current), [where])
  const { width, shown, viewport, choose } = usePanelWidth(where, sized, wide)
  // The width full screen grows from and shrinks back to.
  const sideWidth = useRef(0)
  if (view === 'side' && shown) sideWidth.current = shown
  const setFrom = useCallback(() => {
    const target = where === 'explore' ? sized()?.closest<HTMLElement>('.atlas') : sheet.current
    target?.style.setProperty('--lm-from', (sideWidth.current || 420) + 'px')
  }, [where, sized])
  const grow = useCallback(() => {
    setFrom()
    setView('full')
  }, [setFrom])
  const shrink = useCallback(() => {
    setFrom()
    setView(wide && motion() ? 'shrinking' : 'side')
  }, [setFrom, wide])
  useEffect(() => {
    if (view !== 'shrinking') return
    const t = setTimeout(() => setView('side'), 260)
    return () => clearTimeout(t)
  }, [view])
  // The address says when the story is full screen, so a copied or shared link opens it so.
  useEffect(() => {
    if (where !== 'explore') return
    const query = new URLSearchParams(location.search)
    if (!query.get('landmark')) return
    if (full === (query.get('view') === 'full')) return
    if (full) query.set('view', 'full')
    else query.delete('view')
    window.history.replaceState(window.history.state, '', location.pathname + '?' + query)
  }, [where, full, slug])
  useEffect(() => {
    let live = true
    setStory(undefined)
    setFailed(false)
    setCopied(undefined)
    loadStory(slug)
      .then((s) => live && (s ? setStory(s) : setFailed(true)))
      .catch(() => live && setFailed(true))
    // A new landmark starts at its top; on /explore the panel round the drawer is what scrolls.
    const scroller = where === 'explore' ? sheet.current?.parentElement : sheet.current
    scroller?.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
    return () => {
      live = false
    }
  }, [slug, where])
  // Escape shrinks a full-screen story, then closes it, unless a photograph is open or the reader is typing.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
      if ((e.target as HTMLElement).closest?.('input, select, textarea')) return
      if (full) shrink()
      else close()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [close, full, shrink])
  const share = useCallback(() => {
    const url = location.origin + shareHref(slug, full)
    const done = () => setCopied('done')
    const fallback = () => {
      // Without the clipboard API, a selected field lets the reader copy it themselves.
      const field = document.createElement('textarea')
      field.value = url
      field.setAttribute('readonly', '')
      field.style.position = 'fixed'
      field.style.opacity = '0'
      document.body.appendChild(field)
      field.select()
      const ok = document.execCommand?.('copy')
      field.remove()
      setCopied(ok ? 'done' : 'failed')
    }
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(done, fallback)
    else fallback()
  }, [slug, full])
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(undefined), 2400)
    return () => clearTimeout(t)
  }, [copied])
  const items = useMemo(() => (story ? story.media.map(asItem) : []), [story])
  if (!l) return null
  const mapYear = where === 'explore' ? year : undefined
  const lead = story ? leadOf(story.media, story.lead, mapYear) : -1
  const leadPhoto = lead >= 0 ? story!.media[lead] : undefined
  const yearNote =
    leadPhoto && mapYear !== undefined && mapYear < present && leadPhoto.year !== mapYear
      ? `Photographed in ${leadPhoto.year}. The map is set to ${mapYear}.`
      : undefined
  const place = placeOf(l)
  const lost = isLost(l)
  // A lost landmark is shown in the last year it stood on land drawn from a map of that time.
  const thenYear = lost ? standingYear(l) : null
  const then = where === 'explore' && seeYear && thenYear !== null
  const shownIn = year ?? 0
  const told = story ? unsettledStory(l.slug, story) : undefined
  const [intro, ...rest] = told
    ? told.record
      ? [told.record.summary, ...told.paragraphs]
      : told.paragraphs
    : []
  const dates = told?.record
    ? told.record.milestones
    : lost && l.year_built !== null && l.year_demolished !== null
      ? [
          { date: String(l.year_built), year: l.year_built, text: 'Built' },
          { date: String(l.year_demolished), year: l.year_demolished, text: 'Demolished' },
        ]
      : []
  // What the map's year means for this landmark. Today, for a standing landmark, goes without saying.
  const yearLine =
    where !== 'explore' || year === undefined
      ? undefined
      : l.year_built !== null && shownIn < l.year_built
        ? `Not yet built in ${shownIn}. It dates from ${l.year_built}.`
        : l.year_built === null && shownIn < present
          ? 'Its opening date is not yet known, so the map shows it today only.'
          : lost && l.year_demolished !== null && shownIn >= l.year_demolished
            ? `Gone by ${shownIn}: demolished ${l.year_demolished}. Its site is marked with a ghost ring.`
            : lost
              ? `Standing in ${shownIn}. Demolished ${l.year_demolished}.`
              : shownIn < present
                ? `Standing in ${shownIn}, the year the map shows.`
                : undefined
  const lifespan = l.era_label.replace(/\s*\(Lost\)$/, '')
  const kind = kinds[l.category]
  const primary = where === 'home' || !!then
  const copy = (
    <button className="lmCopy" onClick={share} aria-live="polite">
      {copied === 'done' ? (
        <Check size={17} aria-hidden="true" />
      ) : (
        <Link2 size={17} aria-hidden="true" />
      )}
      {copied === 'done' ? 'Link copied' : copied === 'failed' ? 'Copy failed' : 'Copy link'}
    </button>
  )
  return (
    <>
    <section
      ref={sheet}
      className={
        'lmDrawer ' + where + (expanded ? ' expanded' : '') + (lost ? ' lost' : '') + (view !== 'side' ? ' ' + view : '')
      }
      style={where === 'home' && width && view === 'side' ? { width } : undefined}
      data-landmark-drawer={l.slug}
      data-view={view}
      aria-labelledby="lm-drawer-title"
      role={where === 'home' ? 'dialog' : 'region'}
      aria-modal={where === 'home' ? false : undefined}
    >
      <SheetBar
        back={where === 'explore' ? 'All landmarks' : undefined}
        onClose={close}
        closeLabel="Close landmark story"
        title={l.name}
        scrolled={scrolled}
        expanded={expanded}
        onExpand={setExpanded}
        full={full}
        onFull={(on) => (on ? grow() : shrink())}
      />

      <header className="lmHead">
        {kind && <p className="lmKind">{kind}</p>}
        <h2 id="lm-drawer-title" ref={heading} tabIndex={-1}>
          {l.name}
        </h2>
        <p className="lmAddress">
          <MapPin size={16} aria-hidden="true" /> {l.address}
        </p>
        <p className={'lmState ' + l.status}>
          <StatusDot status={l.status} />
          <span>
            {statusLabel(l)} · {lifespan}
          </span>
        </p>
        {yearLine && (
          <p className="lmYearNote" data-year-note>
            <Clock size={15} aria-hidden="true" />
            {yearLine}
          </p>
        )}
      </header>

      <div className="lmBody">
        {story ? (
          <PhotoCollection
            key={l.slug + ':' + lead}
            title={l.name}
            items={items}
            featured={lead}
            note={yearNote}
            large={full}
          />
        ) : (
          !failed && l.cover && <div className="lmPhotoWait" aria-hidden="true" />
        )}

        {primary && (
          <div className="lmActions">
            {where === 'home' ? (
              <Link className="primary" href={exploreHref(l.slug)}>
                <Navigation size={17} aria-hidden="true" /> Fly to on 3D map
              </Link>
            ) : then ? (
              shownIn === thenYear ? (
                <button className="primary" onClick={() => seeYear!(2026)}>
                  <Clock size={17} aria-hidden="true" /> See the site today
                </button>
              ) : (
                <button className="primary" onClick={() => seeYear!(thenYear!)}>
                  <Clock size={17} aria-hidden="true" /> See it in {thenYear}
                </button>
              )
            ) : null}
            {copy}
          </div>
        )}

        {!story && !failed && <p className="lmIntro lmLoading">{l.pin_summary}</p>}
        {failed && (
          <p className="lmIntro lmLoading">
            {l.pin_summary} <Link href={exploreHref(l.slug)}>Open it on the map</Link>
          </p>
        )}
        {story && intro && <p className="lmIntro">{intro}</p>}
        {l.slug === 'tampa-general-hospital' && (
          <p>
            <Link className="textlink" href="/stories/interwar-1927-1945/a-hospital-on-the-park">
              Read how Tampa Municipal Hospital opened on the park. The opening bed count is still unsettled.
            </Link>
          </p>
        )}
        {l.slug === 'peter-o-knight-airport' && (
          <p>
            <Link className="textlink" href="/stories/interwar-1927-1945/the-downtown-airport">
              Read the downtown airport story. The opening year is still unsettled.
            </Link>
          </p>
        )}
        {rest.length > 0 && (
          <details className="lmMore">
            <summary>
              <span>Continue reading</span>
            </summary>
            <div className="lmStory">
              {rest.map((p) => (
                <p key={p.slice(0, 48)}>{p}</p>
              ))}
            </div>
          </details>
        )}

        {story && story.highlights.length > 0 && (
          <section className="lmSection" aria-labelledby="lm-facts">
            <h3 id="lm-facts">Key facts</h3>
            <ul className="lmFacts">
              {story.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </section>
        )}

        {dates.length > 1 && (
          <section className="lmSection" aria-labelledby="lm-dates">
            <h3 id="lm-dates">Timeline</h3>
            <ol className="landmarkDates">
              {dates.map((m) => (
                <li
                  key={m.date + m.text}
                  data-current={
                    mapYear !== undefined && mapYear < present && m.year <= mapYear
                      ? 'past'
                      : undefined
                  }
                >
                  <time>{m.date}</time>
                  <span>{m.text}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <OldTampaPhotos landmark={l.slug} />

        <section className="lmSection" aria-labelledby="lm-nearby">
          <h3 id="lm-nearby">Nearby places</h3>
          <ul className="lmNearby">
            {l.nearest.map((n) => (
              <li key={n.slug}>
                <button onClick={() => select(n.slug)} data-nearby={n.slug}>
                  <StatusDot status={n.status} />
                  <span>
                    <b>{n.name}</b>
                    <small>
                      {distance(n.distance_m)} · {miles(n.distance_mi)} away
                    </small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <div className="lmDisclosures">
          {story && (
            <details className="lmDetails" data-technical>
              <summary>
                {story.record ? 'Measurements and map notes' : 'How the map shows it'}
              </summary>
              {story.record && (
                <>
                  <p className="lmDetailsLead">
                    {story.record.kind}: measured and published figures.
                  </p>
                  <dl className="landmarkFacts">
                    {story.record.facts.map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <h4>What on the map is measured, and what is dressing</h4>
                  {story.record.cautions.map((c) => (
                    <p className="caution" key={c}>
                      {c}
                    </p>
                  ))}
                </>
              )}
              <p className="caution">
                The pin stands at {precisionWords[l.precision] ?? 'an approximate position'}.
                Photographs are shown from their archives’ own addresses and are not copied here.
              </p>
            </details>
          )}
          {story && story.sources.length > 0 && (
            <details className="lmDetails lmSources">
              <summary>Sources and references ({story.sources.length})</summary>
              <ul>
                {story.sources.map((s) => (
                  <li key={s.id} data-source-id={s.id}>
                    {s.url ? (
                      <a href={s.url} target="_blank" rel="noreferrer">
                        {s.title}
                      </a>
                    ) : (
                      s.title
                    )}
                    <small>
                      {s.publisher}
                      {s.date ? ` · ${s.date}` : ''}
                    </small>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>

        {memories && (
          <div className="lmSection lmMemories">
            <MemoriesPanel key={l.slug} groups={[memories]} from={exploreHref(l.slug)} invite={`Do you remember ${l.name}?`} />
          </div>
        )}

        <section className="lmSection lmCommunity" aria-labelledby="lm-more">
          <h3 id="lm-more">{local && !memories ? 'Know this place?' : 'More about this place'}</h3>
          {local && !memories && (
            <p>
              Memories, family photographs and corrections help the record. Contributions are
              reviewed before anything is published.
            </p>
          )}
          <div className="lmRecords">
            {!primary && copy}
            {local && !memories && (
              <Link
                className="secondary"
                href={'/community' + (place ? '?place=' + place.slug : '')}
              >
                <Feather size={16} aria-hidden="true" /> Share a memory
              </Link>
            )}
            {place &&
              (openPlace ? (
                <button className="secondary" onClick={() => openPlace(place.slug)}>
                  Open the place record on the map <ArrowUpRight size={15} aria-hidden="true" />
                </button>
              ) : (
                <Link className="secondary" href={'/places/' + place.slug}>
                  Read the place record <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              ))}
            {l.slug === 'the-village-east-davis-blvd' && (
              <Link className="secondary" href="/village">
                Every Village building and business <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            )}
            {where === 'home' && (
              <Link className="secondary" href={exploreHref(l.slug)}>
                See it on the 3D map <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            )}
          </div>
        </section>
      </div>
    </section>
    {wide && view === 'side' && (
      <ResizeHandle where={where} sized={sized} shown={shown} viewport={viewport} choose={choose} />
    )}
    </>
  )
}
/** Keep disputed opening figures from reading as settled on the landmark drawer. */
function unsettledStory(slug: string, story: LandmarkStory): LandmarkStory {
  if (slug === 'tampa-general-hospital' && story.record) {
    return {
      ...story,
      record: {
        ...story.record,
        summary:
          'The island’s north point has been a hospital since 1927, when Tampa Municipal Hospital opened on land D. P. Davis deeded to the City. The opening bed count is still unsettled. It was renamed Tampa General in 1956 and has been rebuilt in stages ever since.',
        milestones: story.record.milestones.map((m) =>
          m.text === 'Opens as 186-bed Tampa Municipal Hospital'
            ? { ...m, text: 'Opens as Tampa Municipal Hospital. The opening bed count is still unsettled.' }
            : m.text === 'D. P. Davis site deed and $1M bond'
              ? { ...m, text: 'D. P. Davis site deed and a hospital bond. The bond amount is still unsettled.' }
              : m,
        ),
      },
    }
  }
  if (slug === 'peter-o-knight-airport' && story.record) {
    return {
      ...story,
      paragraphs: story.paragraphs.map((p) =>
        p.replace(
          'operating by 1936–1937',
          'with an opening year that is still unsettled',
        ),
      ),
      record: {
        ...story.record,
        summary:
          'A WPA airfield of the 1930s, once Tampa’s airline terminal and now a general aviation field of 110 acres. Its 1938 limestone administration building served Eastern and National Airlines. The year those airlines left is still unsettled.',
        milestones: story.record.milestones.map((m) =>
          m.date === 'June 1934 to 1935'
            ? { ...m, date: 'June 1934', text: 'WPA airport and seaplane basin construction begins. The opening year is still unsettled.' }
            : m.text.includes('until 1946')
              ? { ...m, text: 'Limestone administration building completed. The year the airlines left is still unsettled.' }
              : m,
        ),
      },
    }
  }
  return story
}

export type { CatalogLandmark }
