'use client'
// The home page's landmarks: a few calm pins over the illustration, the band of featured places
// below the fold, and the story drawer they both open in place. Every pin and card is a link to
// the landmark on the 3D map, so it still works before the page's script has run.
import { createContext, useCallback, useContext, useState, type MouseEvent, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { ArrowRight, Building2, Landmark, Navigation, Plane, Store, Waves } from 'lucide-react'
import { catalog, exploreHref, isLost, landmarkBySlug, lifespan, type CatalogLandmark } from '@/content/landmark-catalog'
import { Photo, Plate, StatusPill, setOf } from './parts'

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

const heroPins: { slug: string; className: string; icon: ReactNode; label?: string; phone: boolean }[] = [
  { slug: 'roy-jenkins-pool', className: 'swim', icon: <Waves size={17} />, label: 'Roy Jenkins Pool', phone: true },
  { slug: 'merry-makers-club', className: 'club', icon: <Building2 size={15} />, label: 'Merry Makers Club', phone: false },
  { slug: 'the-village-east-davis-blvd', className: 'shops', icon: <Store size={16} />, label: 'The Village', phone: true },
  { slug: 'davis-islands-coliseum', className: 'coliseum', icon: <Landmark size={15} />, phone: false },
  { slug: 'peter-o-knight-airport', className: 'air', icon: <Plane size={16} />, label: 'Peter O. Knight Airport', phone: true },
]
/**
 * Five pins on a wide screen and three on a phone, placed by hand over the illustration: it is an
 * artist's view, not the map, so a pin marks roughly where the place is drawn. The one lost
 * landmark is a ghost.
 */
export function HeroPins() {
  return (
    <>
      {heroPins.map((p) => (
        <HeroPin key={p.slug} {...p} />
      ))}
    </>
  )
}
function HeroPin({ slug, className, icon, label, phone }: (typeof heroPins)[number]) {
  const l = landmarkBySlug(slug)!
  const onClick = useOpen(slug)
  const lost = isLost(l)
  const name = label ?? (lost ? `Coliseum · ${lifespan(l)}` : l.name)
  return (
    <a
      href={exploreHref(slug)}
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
const featured = catalog.filter((l) => l.hero_featured)
// North to south, as research ordered them for the hero, with the lost ones where they stood.
const order = (list: CatalogLandmark[]) => [...list].sort((a, b) => b.point[1] - a.point[1])

/** "Iconic Places & Lost Landmarks": the ten featured landmarks, with their archival photographs. */
export function IconicPlaces() {
  const [filter, setFilter] = useState<Filter>('all')
  const shown = order(featured).filter((l) => (filter === 'all' ? true : filter === 'lost' ? isLost(l) : !isLost(l)))
  return (
    <section className="wrap featured lmBand" aria-labelledby="iconic-places">
      <div className="sectionHead">
        <h2 id="iconic-places">Iconic Places &amp; Lost Landmarks</h2>
        <Link href="/explore" aria-label={`See all ${catalog.length} landmarks on the 3D map`}>
          See all {catalog.length} <ArrowRight size={18} />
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
function LandmarkCard({ landmark: l }: { landmark: CatalogLandmark }) {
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
          <a href={exploreHref(l.slug)} onClick={onClick} aria-haspopup="dialog">
            {l.name}
          </a>
        </h3>
        <p className="lmCardEra">{l.era_label}</p>
        <p className="lmCardSummary">{l.pin_summary}</p>
        <Link className="lmCardMap" href={exploreHref(l.slug)} aria-label={`${l.name} on the 3D map`}>
          <Navigation size={13} /> On the 3D map
        </Link>
        {l.cover && <p className="lmCardCredit">{l.cover.credit_line.replace(/\s*\((?:NoC-US|CC [^)]+)\)\.?$/, '').replace(/\.$/, '')}</p>}
      </article>
    </li>
  )
}
