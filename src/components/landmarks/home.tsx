'use client'
// The home page's landmarks: a few calm pins over the illustration, the band of featured places
// below the fold, and the story drawer they both open in place. Every pin and card is a link to
// the landmark on the 3D map, so it still works before the page's script has run.
//
// Each pin and card is given what it prints by the server (home-landmarks.tsx). Nothing here may
// import the landmark catalog, only its types: what a file marked 'use client' imports goes to the
// browser with it, and the catalog brings the landmark index and the site's own records, 213 kB of
// script that every page would then fetch ahead for its link home. The drawer reads them, and is
// fetched when a pin or a card is first pressed. tests/home-records.test.ts holds the line.
import { createContext, useCallback, useContext, useState, type MouseEvent, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { ArrowRight, Navigation } from 'lucide-react'
import type { CatalogLandmark, Cover } from '@/content/landmark-catalog'
import { isLost, lifespan } from '@/content/landmark-status'
import { Photo, Plate, StatusPill, setOf } from './parts'

/** What a pin prints of its landmark, with its address on the 3D map. */
export type PinLandmark = Pick<CatalogLandmark, 'slug' | 'name' | 'status' | 'year_built' | 'year_demolished' | 'era_label'> & { href: string }
/** What a card prints of its landmark, and of the photograph on it. */
export type CardLandmark = PinLandmark &
  Pick<CatalogLandmark, 'address' | 'pin_summary'> & { cover: Pick<Cover, 'thumb_url' | 'image_url' | 'caption' | 'year' | 'credit_line'> | null }

const StoryDrawer = dynamic(() => import('./drawer'), { ssr: false })

const Opener = createContext<(slug: string) => void>(() => {})
/** Holds the one drawer of the page, and lets any pin or card below it open a landmark. */
export function LandmarkHost({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<string>()
  const [from, setFrom] = useState<HTMLElement | null>(null)
  const close = useCallback(() => {
    setOpen(undefined)
    // Focus goes back to whatever opened the drawer.
    from?.focus({ preventScroll: true })
  }, [from])
  const show = useCallback((slug: string) => {
    setFrom((current) => current ?? (document.activeElement as HTMLElement | null))
    setOpen(slug)
  }, [])
  return (
    <Opener.Provider value={show}>
      {children}
      {open && <StoryDrawer key="drawer" slug={open} where="home" close={close} select={show} />}
    </Opener.Provider>
  )
}
/** A click opens the drawer here; a click that asks for a new tab follows the link. */
function useOpen(slug: string) {
  const open = useContext(Opener)
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    open(slug)
  }
}

/** One pin over the illustration. Which pins there are, and where, is in home-landmarks.tsx. */
export function HeroPin({ landmark: l, className, icon, label, phone }: { landmark: PinLandmark; className: string; icon: ReactNode; label?: string; phone: boolean }) {
  const { slug } = l
  const onClick = useOpen(slug)
  const lost = isLost(l)
  const name = label ?? (lost ? `Coliseum · ${lifespan(l)}` : l.name)
  return (
    <a
      href={l.href}
      className={'pin ' + className + (lost ? ' ghost' : '') + (phone ? '' : ' wide')}
      data-hero-pin={slug}
      aria-haspopup="dialog"
      // A lost landmark's pin reads "Coliseum · 1925–67", which is not in the catalog's name for it. Its name begins
      // with the words on the pin, as they are written there, so that they can be spoken to voice control (WCAG 2.5.3).
      // The catalog's name holds the words on every other pin.
      aria-label={`${lost ? name + ', lost landmark' : l.name}: open its story`}
      onClick={onClick}
    >
      {icon}
      {name}
    </a>
  )
}

const filters = [
  { id: 'all', label: 'All' },
  { id: 'standing', label: 'Standing' },
  { id: 'lost', label: 'Lost · 1925–67' },
] as const
type Filter = (typeof filters)[number]['id']

/**
 * "Iconic Places & Lost Landmarks": the ten featured landmarks, with their archival photographs.
 * They come in the order they are shown, with the number of landmarks in the whole catalog.
 */
export function LandmarkBand({ landmarks, total }: { landmarks: CardLandmark[]; total: number }) {
  const [filter, setFilter] = useState<Filter>('all')
  const shown = landmarks.filter((l) => (filter === 'all' ? true : filter === 'lost' ? isLost(l) : !isLost(l)))
  return (
    <section className="wrap featured lmBand" aria-labelledby="iconic-places">
      <div className="sectionHead">
        <h2 id="iconic-places">Iconic Places &amp; Lost Landmarks</h2>
        <Link href="/explore" aria-label={`See all ${total} landmarks on the 3D map`}>
          See all {total} <ArrowRight size={18} />
        </Link>
      </div>
      <div className="lmBandIntro">
        <p>
          The hotels, clubs and landmarks people know, and three big buildings the island lost between 1965 and 1967.
        </p>
        <div className="lmPills" role="group" aria-label="Show landmarks">
          {filters.map((f) => (
            <button key={f.id} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>
      <ul className="lmCards" aria-live="polite">
        {shown.map((l) => (
          <LandmarkCard key={l.slug} landmark={l} />
        ))}
      </ul>
    </section>
  )
}
function LandmarkCard({ landmark: l }: { landmark: CardLandmark }) {
  const onClick = useOpen(l.slug)
  const lost = isLost(l)
  return (
    <li className={lost ? 'lost' : ''} data-landmark-card={l.slug}>
      <article>
        <div className="lmCardPicture">
          {l.cover ? (
            <Photo src={l.cover.thumb_url} srcSet={setOf(l.cover)} sizes="(max-width: 740px) 78vw, (max-width: 1100px) 31vw, 19vw" alt={`${l.cover.caption} (${l.cover.year})`} landmark={l} compact />
          ) : (
            <Plate landmark={l} compact />
          )}
          {l.cover && <span className="lmCardYear">{l.cover.year}</span>}
        </div>
        <StatusPill landmark={l} small />
        <h3>
          <a href={l.href} onClick={onClick} aria-haspopup="dialog">
            {l.name}
          </a>
        </h3>
        <p className="lmCardEra">{l.era_label}</p>
        <p className="lmCardSummary">{l.pin_summary}</p>
        <Link className="lmCardMap" href={l.href} aria-label={`${l.name} on the 3D map`}>
          <Navigation size={13} /> On the 3D map
        </Link>
        {l.cover && <p className="lmCardCredit">{l.cover.credit_line.replace(/\s*\((?:NoC-US|CC [^)]+)\)\.?$/, '').replace(/\.$/, '')}</p>}
      </article>
    </li>
  )
}
