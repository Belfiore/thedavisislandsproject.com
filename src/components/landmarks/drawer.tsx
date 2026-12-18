'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Check, ChevronUp, Clock, Link2, MapPin, Navigation, X } from 'lucide-react'
import { exploreHref, isLost, landmarkBySlug, placeOf, type CatalogLandmark } from '@/content/landmark-catalog'
import { loadStory, type LandmarkStory } from '@/content/landmark-stories'
import { EraBadge, Photo, Plate, StatusDot, StatusPill, setOf } from './parts'
import { Lightbox } from './lightbox'

/** The year a lost landmark is shown in on "See it in…": the first dated stop of the map it stood in. */
export const thenYear = 1926

const precisionWords: Record<string, string> = {
  parcel_centroid: 'the centre of today’s parcel',
  block_approximate: 'the block, approximately: the building is gone and its parcel lines have changed',
  basin_centroid: 'the middle of the basin',
  bridge_midpoint: 'the middle of the bridge',
  osm_feature_centroid: 'the middle of the mapped park',
  faa_arp: 'the FAA’s airport reference point',
}
const distance = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`)
const miles = (mi: number) => `${mi < 0.1 ? mi.toFixed(2) : mi.toFixed(1)} mi`

/**
 * The story of one landmark, shared by the home page and /explore. On a wide screen it is a side
 * sheet that leaves the map or the page beside it usable; on a phone it is a sheet from the
 * bottom with a handle, so the map above it can still be moved.
 */
export default function StoryDrawer({
  slug,
  where,
  year,
  close,
  select,
  seeYear,
  openPlace,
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
}) {
  const l = landmarkBySlug(slug)
  const [story, setStory] = useState<LandmarkStory>()
  const [failed, setFailed] = useState(false)
  const [photo, setPhoto] = useState<number>()
  const [copied, setCopied] = useState<'done' | 'failed'>()
  const [expanded, setExpanded] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const sheet = useRef<HTMLElement>(null)
  useEffect(() => {
    let live = true
    setStory(undefined)
    setFailed(false)
    setPhoto(undefined)
    setCopied(undefined)
    loadStory(slug)
      .then((s) => live && (s ? setStory(s) : setFailed(true)))
      .catch(() => live && setFailed(true))
    sheet.current?.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
    return () => {
      live = false
    }
  }, [slug])
  // Escape closes the drawer, unless a photograph is open or the reader is typing.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return
      if ((e.target as HTMLElement).closest?.('input, select, textarea')) return
      close()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [close])
  const share = useCallback(() => {
    const url = location.origin + exploreHref(slug)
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
  }, [slug])
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(undefined), 2400)
    return () => clearTimeout(t)
  }, [copied])
  if (!l) return null
  const lead = story?.media.find((m) => m.asset_id === story.lead) ?? story?.media[0]
  const coverSrc = lead ?? l.cover
  const leadIndex = story && lead ? story.media.indexOf(lead) : -1
  const place = placeOf(l)
  const lost = isLost(l)
  const then = where === 'explore' && seeYear && lost && l.year_built !== null && l.year_built <= thenYear
  const shownIn = year ?? 0
  return (
    <section
      ref={sheet}
      className={'lmDrawer ' + where + (expanded ? ' expanded' : '')}
      data-landmark-drawer={l.slug}
      aria-labelledby="lm-drawer-title"
      role={where === 'home' ? 'dialog' : 'region'}
      aria-modal={where === 'home' ? false : undefined}
    >
      <div className="lmHandleBar">
        <button className="lmHandle" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} aria-label={expanded ? 'Show less of the story' : 'Show more of the story'}>
          <span aria-hidden="true" />
          <ChevronUp size={16} aria-hidden="true" />
        </button>
        <button className="lmClose" onClick={close} aria-label="Close landmark story">
          <X size={20} />
        </button>
      </div>
      <div className={'lmHero' + (coverSrc ? '' : ' empty')}>
        {coverSrc ? (
          <button
            className="lmHeroButton"
            onClick={() => leadIndex >= 0 && setPhoto(leadIndex)}
            disabled={leadIndex < 0}
            aria-label={`Enlarge the photograph: ${coverSrc.caption}`}
          >
            <Photo
              src={coverSrc.image_url}
              srcSet={setOf(coverSrc)}
              sizes="(max-width: 740px) 100vw, 460px"
              alt={`${coverSrc.caption} (${coverSrc.year})`}
              landmark={l}
              caption={{ text: coverSrc.caption, date: String(lead ? lead.date : coverSrc.year) }}
            />
          </button>
        ) : (
          <Plate landmark={l} compact note="No archival photograph of this landmark has been verified yet" />
        )}
        {lost && <span className="lmGhostTag">Lost landmark</span>}
      </div>
      {coverSrc && (
        <p className="lmCredit">
          {lead ? lead.date : coverSrc.year} · {coverSrc.credit_line}{' '}
          <a href={coverSrc.source_url} target="_blank" rel="noreferrer">
            Archive record <ArrowUpRight size={12} />
          </a>
        </p>
      )}
      <div className="lmBody">
        <div className="lmBadges">
          <StatusPill landmark={l} />
          <EraBadge era={l.era_label} />
        </div>
        <h2 id="lm-drawer-title" ref={heading} tabIndex={-1}>
          {l.name}
        </h2>
        <p className="lmAddress">
          <MapPin size={14} aria-hidden="true" /> {l.address}
        </p>
        {where === 'explore' && year !== undefined && (
          <p className="lmYearNote" data-year-note>
            <Clock size={14} aria-hidden="true" />
            {l.year_built !== null && shownIn < l.year_built
              ? `Not yet built in ${shownIn}. It dates from ${l.year_built}.`
              : l.year_built === null && shownIn < 2026
                ? `Its opening date is not yet known, so the map shows it today only.`
                : lost && l.year_demolished !== null && shownIn >= l.year_demolished
                  ? `Gone by ${shownIn}: demolished ${l.year_demolished}. Its site is marked with a ghost ring.`
                  : lost
                    ? `Standing in ${shownIn}. Demolished ${l.year_demolished}.`
                    : `${shownIn >= 2026 ? 'Today' : shownIn} on the map.`}
          </p>
        )}
        <div className="lmActions">
          {where === 'home' ? (
            <Link className="primary" href={exploreHref(l.slug)}>
              <Navigation size={16} /> Fly to on 3D map
            </Link>
          ) : then ? (
            shownIn === thenYear ? (
              <button className="primary" onClick={() => seeYear!(2026)}>
                <Clock size={16} /> See the site today
              </button>
            ) : (
              <button className="primary" onClick={() => seeYear!(thenYear)}>
                <Clock size={16} /> See it in {thenYear}
              </button>
            )
          ) : null}
          <button className="lmCopy" onClick={share} aria-live="polite">
            {copied === 'done' ? <Check size={16} /> : <Link2 size={16} />}
            {copied === 'done' ? 'Link copied' : copied === 'failed' ? 'Copy failed' : 'Copy link'}
          </button>
        </div>
        <ul className="lmHighlights" aria-label="Highlights">
          {(story?.highlights ?? []).map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
        {!story && !failed && <p className="lmLoading">{l.pin_summary}</p>}
        {failed && (
          <p className="lmLoading">
            {l.pin_summary} <Link href={exploreHref(l.slug)}>Open it on the map</Link>
          </p>
        )}
        {story && (
          <div className="lmStory">
            {story.paragraphs.map((p) => (
              <p key={p.slice(0, 40)}>{p}</p>
            ))}
          </div>
        )}
        {story && story.media.length > 0 && (
          <>
            <h3>
              Photographs{' '}
              <small>
                {story.media.length === 1 ? story.media[0].year : `${story.media.length} · ${story.media[0].year} to ${story.media[story.media.length - 1].year}`}
              </small>
            </h3>
            <ul className="lmStrip" aria-label={`Photographs of ${l.name}, oldest first`}>
              {story.media.map((m, i) => (
                <li key={m.asset_id} data-asset={m.asset_id}>
                  <button onClick={() => setPhoto(i)} aria-label={`Enlarge: ${m.caption}, ${m.date}`}>
                    <Photo src={m.thumb_url} alt={`${m.caption} (${m.date})`} landmark={l} compact />
                  </button>
                  <span className="lmStripDate">{m.date}</span>
                  <span className="lmStripCredit">
                    {m.credit_line.replace(/\s*\((?:NoC-US|CC [^)]+)\)\.?$/, '').replace(/\.$/, '')} ·{' '}
                    <a href={m.source_url} target="_blank" rel="noreferrer">
                      Record
                    </a>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {story?.record && (
          <>
            <h3>{story.record.kind} · measured and published figures</h3>
            <dl className="landmarkFacts">
              {story.record.facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <h3>Timeline</h3>
            <ol className="landmarkDates">
              {story.record.milestones.map((m) => (
                <li key={m.date + m.text}>
                  <time>{m.date}</time>
                  <span>{m.text}</span>
                </li>
              ))}
            </ol>
            <details className="lmDetails">
              <summary>What on the map is measured, and what is dressing</summary>
              {story.record.cautions.map((c) => (
                <p className="caution" key={c}>
                  {c}
                </p>
              ))}
            </details>
          </>
        )}
        <h3>Nearby places</h3>
        <ul className="lmNearby">
          {l.nearest.map((n) => (
            <li key={n.slug}>
              <button onClick={() => select(n.slug)} data-nearby={n.slug}>
                <StatusDot status={n.status} />
                <span>
                  <b>{n.name}</b>
                  <small>
                    {distance(n.distance_m)} · {miles(n.distance_mi)}
                  </small>
                </span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        {(place || l.slug === 'the-village-east-davis-blvd') && (
          <div className="lmRecords">
            {place &&
              (openPlace ? (
                <button className="secondary" onClick={() => openPlace(place.slug)}>
                  Open the place record on the map <ArrowUpRight size={15} />
                </button>
              ) : (
                <Link className="secondary" href={'/places/' + place.slug}>
                  Read the place record <ArrowUpRight size={15} />
                </Link>
              ))}
            {l.slug === 'the-village-east-davis-blvd' && (
              <Link className="secondary" href="/village">
                Every Village building and business <ArrowUpRight size={15} />
              </Link>
            )}
          </div>
        )}
        {story && story.sources.length > 0 && (
          <details className="lmDetails lmSources">
            <summary>Sources ({story.sources.length})</summary>
            <ul>
              {story.sources.map((s) => (
                <li key={s.id}>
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
            <p className="caution">
              Photographs are shown from their archives’ own addresses and are not copied here. The pin stands at{' '}
              {precisionWords[l.precision] ?? 'an approximate position'}.
            </p>
          </details>
        )}
      </div>
      {story && photo !== undefined && <Lightbox photos={story.media} index={photo} landmark={l} onIndex={setPhoto} onClose={() => setPhoto(undefined)} />}
    </section>
  )
}
export type { CatalogLandmark }
