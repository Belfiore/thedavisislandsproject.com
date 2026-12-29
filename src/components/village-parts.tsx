'use client'
// The pieces of a Village card and of a Street View that are given everything they draw: a picture
// or a plate, a credit, and the button that opens a building's street in a window of its own. The
// home page's Village strip is drawn with them, so nothing here may import the Village's records:
// they are 577 kB of script, and what a file marked 'use client' imports goes to the browser with
// it. A Server Component reads the records and hands these the few fields they print
// (building-card.tsx). What reads the records in the browser for itself is village-media.tsx, for
// /explore and /village. tests/home-records.test.ts holds the line.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowUpRight, MapPinned, X } from 'lucide-react'
import { embedUrl, panoUrl, streetCaption, type StreetViewRef } from '@/content/street-view'
import type { Licence } from '@/content/village-media'
import { Print } from './print'

/** The credit every picture carries, linked to its source, with the licence where it has one. */
export function MediaCredit({ credit, href, licence, rights }: { credit: string; href?: string | null; licence?: Licence | null; rights?: string }) {
  return (
    <span className="photoCredit mediaCredit">
      {href ? (
        <a href={href} target="_blank" rel="noreferrer">
          {credit} <ArrowUpRight size={11} />
        </a>
      ) : (
        credit
      )}
      {licence?.href ? (
        <>
          {' · '}
          <a rel="license noreferrer" target="_blank" href={licence.href}>
            {licence.name}
          </a>
        </>
      ) : licence ? (
        ' · ' + licence.name
      ) : rights ? (
        ' · ' + rights
      ) : null}
    </span>
  )
}

/**
 * A live Google Street View, through the Embed API, lazy-loaded. Nothing is stored. Without a key in
 * the environment it is a link to the same view in Google Maps.
 */
export function StreetEmbed({ sv, title, eager = false }: { sv: StreetViewRef; title: string; eager?: boolean }) {
  const src = embedUrl(sv)
  return src ? (
    <iframe
      className="streetEmbed"
      src={src}
      title={`${title} · ${streetCaption(sv)}`}
      loading={eager ? 'eager' : 'lazy'}
      // The embed key is restricted to the site's addresses, so the page's address is sent.
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
    />
  ) : (
    <a className="streetEmbed streetLink" href={panoUrl(sv)} target="_blank" rel="noreferrer">
      <MapPinned size={22} aria-hidden />
      <span>{title}</span>
      <small>
        Open {streetCaption(sv)} in Google Maps <ArrowUpRight size={12} />
      </small>
    </a>
  )
}

/** "Google Street View, December 2025", linked to the same view in Google Maps. */
export const StreetCredit = ({ sv }: { sv: StreetViewRef }) => (
  <span className="photoCredit mediaCredit">
    <a href={panoUrl(sv)} target="_blank" rel="noreferrer">
      {streetCaption(sv)} <ArrowUpRight size={11} />
    </a>
  </span>
)

/** A full-window dialog. Escape and a click beside the content close it, and nothing else. */
function Sheet({
  label,
  onClose,
  onKeyDown,
  className = '',
  children,
}: {
  label: string
  onClose: () => void
  onKeyDown?: (e: KeyboardEvent) => void
  className?: string
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      className={'photoView mediaSheet ' + className}
      aria-label={label}
      onClose={onClose}
      onKeyDown={onKeyDown}
      onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
    >
      <button className="sheetClose" aria-label="Close" onClick={() => dialog.current?.close()}>
        <X size={24} />
      </button>
      {children}
    </dialog>
  )
}

/** "View street": a button that opens the building's live street view in a window of its own. */
export function StreetButton({ sv, title, className = '' }: { sv: StreetViewRef; title: string; className?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className={'secondary streetButton ' + className} onClick={() => setOpen(true)} aria-label={'View street · ' + title}>
        <MapPinned size={15} aria-hidden /> <span className="streetLabel">View street</span>
      </button>
      {open && (
        <Sheet label={'Street view · ' + title} onClose={() => setOpen(false)}>
          <StreetEmbed sv={sv} title={title} eager />
          <p>
            <StreetCredit sv={sv} />
          </p>
        </Sheet>
      )}
    </>
  )
}

/** The picture on a list or strip card: a photograph with its date, or a plate with the building's title. */
export function CardPicture({ picture, name, address, eager }: { picture?: { image: string; date: string; caption: string } | null; name: string; address: string; eager?: boolean }) {
  return (
    <div className="photo buildingPicture">
      {picture ? (
        <>
          <Print src={picture.image} alt={picture.caption || name} eager={eager} />
          <span className="photoDate">{picture.date}</span>
        </>
      ) : (
        <span className="addressPlate titlePlate" role="img" aria-label={`${name} · ${address}`}>
          <b>{name}</b>
          <span>{address}</span>
        </span>
      )}
    </div>
  )
}
