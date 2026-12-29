'use client'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowUpRight, Images, MapPinned, X } from 'lucide-react'
import {
  atCaptureText,
  byDecade,
  categoryLabel,
  dateLead,
  displayTitle,
  embedUrl,
  galleryOf,
  historyItems,
  isAerialText,
  isStreet,
  businessMedia,
  mediaOf,
  panoUrl,
  showsImage,
  streetCaption,
  streetOf,
  streetscape,
  type Category,
  type Licence,
  type MediaItem,
  type StreetViewRef,
} from '@/content/village-media'
import { business, occupanciesOf } from '@/content/village'
import { Print } from './print'
import { Lightbox, StagePlain, ZoomImage } from './viewer/lightbox'
import { fullResolution } from './viewer/full-resolution'

/** How an item may be reused, in a word or two. Never "link only" beside a picture that is shown. */
export const rightsText = (i: MediaItem) =>
  i.licence?.name ??
  {
    credited_link: 'Rights held by the source',
    streetview_live: '',
    aerial_crop_pending: 'Public domain',
    restricted_reference: 'Not cleared to show here',
    open: '',
  }[i.display_class]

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
const ItemCredit = ({ item }: { item: MediaItem }) => (
  <MediaCredit credit={item.credit} href={item.streetview ? panoUrl(item.streetview) : item.url} licence={item.licence} rights={rightsText(item)} />
)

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
const StreetCredit = ({ sv }: { sv: StreetViewRef }) => (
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

/** The building's main photo for today: its chosen archival photograph, or a live street view. */
export function MainPhoto({ id, title }: { id: string; title: string }) {
  const main = mediaOf(id)?.main_photo
  if (!main) return null
  return main.type === 'archival_photo' ? (
    <figure className="leadPhoto mainPhoto" data-asset-id={main.asset_id}>
      <div className="photo buildingPicture">
        <Print src={main.image_url} alt={main.caption || title} eager />
        <span className="photoDate">{dateLead(main.date_label)}</span>
      </div>
      <figcaption>
        <MediaCredit credit={main.credit} href={main.url} licence={main.licence} />
      </figcaption>
    </figure>
  ) : (
    <figure className="leadPhoto mainPhoto mainStreet" data-asset-id={main.asset_id}>
      <StreetEmbed sv={main} title={title} />
      <figcaption>
        <StreetCredit sv={main} />
      </figcaption>
    </figure>
  )
}

/**
 * A small picture of an item, for the timeline, a business card or a strip. A plate's words are read, not hidden:
 * the button that wraps it is named by them.
 */
function Thumb({ item, title }: { item: MediaItem; title: string }) {
  if (showsImage(item)) return <Print src={item.image_url!} alt={item.caption || title} />
  if (isStreet(item))
    return (
      <span className="thumbPlate street">
        <MapPinned size={20} aria-hidden />
        <small>Street View</small>
      </span>
    )
  return (
    <span className="thumbPlate">
      <small>{categoryLabel[item.category]}</small>
    </span>
  )
}
/** "oblique_after" reads "oblique view, after"; "front_near" reads "front view, near". */
const angleText = (angle: string) => {
  const [side, ...rest] = angle.split('_')
  return [side + ' view', ...rest].join(', ')
}
const captionOf = (i: MediaItem) => (isStreet(i) ? streetCaption(i.streetview) + (i.streetview.angle ? ` · ${angleText(i.streetview.angle)}` : '') : i.caption)

/**
 * The button that opens the gallery at one item. It has no aria-label: its name is what it does, then what it shows
 * in the order it shows it, then what it cannot show. So the words on a plate, a date on the picture and the words
 * that stand in for a picture that did not load are all in the name, and can be spoken to voice control (WCAG 2.5.3).
 * A photograph gives its caption as its description. A plate has no description, so its caption is added, with its
 * date where the button does not show one.
 */
function OpenInGallery({ item, title, onOpen, dated = false }: { item: MediaItem; title: string; onOpen: (id: string) => void; dated?: boolean }) {
  const unseen = [!dated && item.date_label, !showsImage(item) && captionOf(item)].filter(Boolean)
  return (
    <button className="photo mediaOpen" onClick={() => onOpen(item.asset_id)}>
      <span className="srOnly">Open in the gallery · </span>
      <Thumb item={item} title={title} />
      {dated && <span className="photoDate">{dateLead(item.date_label)}</span>}
      {unseen.length > 0 && <span className="srOnly"> · {unseen.join(' · ')}</span>}
    </button>
  )
}

/** One picture as a button that opens the gallery at it, with its date and credit beneath. */
function MediaTile({ item, title, onOpen, note }: { item: MediaItem; title: string; onOpen: (id: string) => void; note?: string }) {
  return (
    <figure className="mediaTile" data-asset-id={item.asset_id} data-display={item.display_class}>
      <OpenInGallery item={item} title={title} onOpen={onOpen} dated />
      <figcaption>
        {note && <span className="tileNote">{note}</span>}
        <ItemCredit item={item} />
      </figcaption>
    </figure>
  )
}

/** One slide of the gallery: the picture, the live view, or for an aerial its dated line of text. */
function Slide({ item, title }: { item: MediaItem; title: string }) {
  if (isStreet(item))
    return (
      <StagePlain>
        <StreetEmbed sv={item.streetview} title={title} eager />
      </StagePlain>
    )
  if (showsImage(item))
    return (
      <ZoomImage
        key={item.asset_id}
        src={item.image_url!}
        // Only open pictures are fetched larger; a credited picture stays at the size its source serves.
        full={item.display_class === 'open' ? fullResolution(item.image_url) : null}
        alt={item.caption || title}
        fallback={<span className="offlinePrint">Preview unavailable · See the source record</span>}
      />
    )
  return (
    <StagePlain>
      <div className="slideText">
        <strong>{dateLead(item.date_label)}</strong>
        <span>{item.caption}</span>
        <small>
          {item.display_class === 'restricted_reference'
            ? 'We do not have permission to show this aerial photograph here.'
            : item.display_class === 'aerial_crop_pending'
              ? 'The full aerial photograph is in the collection linked below.'
              : 'You can see this one at its source.'}
        </small>
        {item.url && (
          <a href={item.url} target="_blank" rel="noreferrer">
            {item.display_class === 'credited_link' ? 'See it at its source' : 'The aerial collection'} <ArrowUpRight size={13} />
          </a>
        )}
      </div>
    </StagePlain>
  )
}

/**
 * Every photograph and view of a building in the site's photo viewer: filter by kind and by
 * business, arrows and swipe to move, and the credit and source on every slide.
 */
export function MediaGallery({ id, title, items, start, onClose }: { id?: string; title: string; items: MediaItem[]; start?: string; onClose: () => void }) {
  const [category, setCategory] = useState<Category | ''>('')
  const [occupancy, setOccupancy] = useState('')
  const [at, setAt] = useState(start ?? items[0]?.asset_id)
  const kinds = [...new Set(items.map((i) => i.category))]
  const businesses = useMemo(
    () =>
      id
        ? occupanciesOf(id)
            .map((o) => ({ o, media: businessMedia(id, o.id) }))
            .filter(({ media }) => media.depicts.length + media.atCapture.length > 0)
            .map(({ o, media }) => ({ id: o.id, name: business(o.business)?.name ?? o.id, ids: new Set([...media.depicts, ...media.atCapture].map((i) => i.asset_id)) }))
        : [],
    [id],
  )
  const shown = items.filter(
    (i) => (!category || i.category === category) && (!occupancy || businesses.find((b) => b.id === occupancy)?.ids.has(i.asset_id) || i.occupancy_ids.includes(occupancy)),
  )
  const index = Math.max(0, shown.findIndex((i) => i.asset_id === at))
  const item = shown[index]
  const step = (by: number) => shown.length > 1 && setAt(shown[(index + by + shown.length) % shown.length].asset_id)
  return (
    <Lightbox
      open
      label={'All photos and media · ' + title}
      onClose={onClose}
      onStep={shown.length > 1 ? step : undefined}
      className="mediaGallery"
      top={
        <div className="galleryFilters" role="group" aria-label="Filter the gallery">
          <label>
            Kind
            <select value={category} onChange={(e) => setCategory(e.target.value as Category | '')}>
              <option value="">All kinds · {items.length}</option>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {categoryLabel[k]} · {items.filter((i) => i.category === k).length}
                </option>
              ))}
            </select>
          </label>
          {businesses.length > 0 && (
            <label>
              Business
              <select value={occupancy} onChange={(e) => setOccupancy(e.target.value)}>
                <option value="">All businesses</option>
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <output aria-live="polite">{shown.length ? `${index + 1} of ${shown.length}` : 'Nothing matches'}</output>
        </div>
      }
      caption={
        item && (
          <p className="slideMeta" data-asset-id={item.asset_id} data-display={item.display_class}>
            <span className="photoDate">{dateLead(item.date_label)}</span>
            <span className="classTag">{categoryLabel[item.category]}</span> {captionOf(item)}
            <br />
            <ItemCredit item={item} />
            {showsImage(item) && item.display_class === 'credited_link' && item.url && (
              <>
                {' · '}
                <a className="sourceCard" href={item.url} target="_blank" rel="noreferrer">
                  See it at its source <ArrowUpRight size={13} />
                </a>
              </>
            )}
          </p>
        )
      }
    >
      {item ? (
        <Slide key={item.asset_id} item={item} title={title} />
      ) : (
        <StagePlain>
          <p>No item matches these filters.</p>
        </StagePlain>
      )}
    </Lightbox>
  )
}

/** Opens the building's gallery from anywhere on its page. */
function useGallery(id: string, title: string) {
  const [start, setStart] = useState<string | null>(null)
  const items = galleryOf(id)
  const gallery = start !== null && <MediaGallery id={id} title={title} items={items} start={start || undefined} onClose={() => setStart(null)} />
  return { open: (asset = '') => setStart(asset), gallery }
}

/** The button that opens every photograph and view of a building. */
export function ViewAll({ id, title }: { id: string; title: string }) {
  const { open, gallery } = useGallery(id, title)
  const count = galleryOf(id).length
  if (!count) return null
  return (
    <>
      <button className="secondary viewAll" onClick={() => open()}>
        <Images size={16} aria-hidden /> View all photos / media · {count}
      </button>
      {gallery}
    </>
  )
}

/**
 * The building's photographs and views from oldest to newest, by decade: a dated line, a caption, a
 * kind and a credit on each. Aerials are lines of text until their crops are served.
 */
export function PhotoTimeline({ id, title, bare = false }: { id: string; title: string; bare?: boolean }) {
  const { open, gallery } = useGallery(id, title)
  const items = galleryOf(id)
  if (!items.length) return null
  // Bare, inside a record's own section: no section or heading of its own.
  const Box = bare ? 'div' : 'section'
  return (
    <Box aria-label={bare ? undefined : 'Photographs over time'} className="photoTimeline">
      {!bare && <h3>Photographs over time</h3>}
      <p className="summary">
        Every photograph and street view we have of this building, oldest first.
      </p>
      <button className="secondary viewAll" onClick={() => open()}>
        <Images size={16} aria-hidden /> View all photos / media · {items.length}
      </button>
      {byDecade(items).map(({ decade, items }) => (
        <div className="mediaDecade" key={decade}>
          <h4>{decade}</h4>
          <ol>
            {items.map((i) =>
              isAerialText(i) ? (
                <li key={i.asset_id + i.category} className="mediaRow aerialRow" data-asset-id={i.asset_id} data-display={i.display_class}>
                  <span className="momentKind">
                    {dateLead(i.date_label)} · {categoryLabel[i.category]}
                  </span>
                  <span>{i.caption}</span>
                  <ItemCredit item={i} />
                </li>
              ) : (
                <li key={i.asset_id + i.category} className="mediaRow" data-asset-id={i.asset_id} data-display={i.display_class}>
                  <OpenInGallery item={i} title={title} onOpen={open} />
                  <span className="mediaRowText">
                    <span className="momentKind">
                      {dateLead(i.date_label)} <span className="classTag">{categoryLabel[i.category]}</span>
                    </span>
                    <span>{captionOf(i)}</span>
                    <ItemCredit item={i} />
                  </span>
                </li>
              ),
            )}
          </ol>
        </div>
      ))}
      {gallery}
    </Box>
  )
}

/**
 * The photographs of one business on its card. Street views taken while it was here are kept
 * apart and worded as such: they show the address, not that the business is in the picture.
 */
export function BusinessPhotos({ building, occupancy, title }: { building: string; occupancy: string; title: string }) {
  // The gallery holds every item of the building, so it carries the building's title.
  const { open, gallery } = useGallery(building, displayTitle(building) ?? title)
  const { depicts, atCapture } = businessMedia(building, occupancy)
  if (!depicts.length && !atCapture.length) return null
  return (
    <div className="businessPhotos">
      {depicts.length > 0 && (
        <div className={'entryPhotos' + (depicts.length > 1 ? ' several' : '')}>
          {depicts.map((i) => (
            <MediaTile key={i.asset_id} item={i} title={title} onOpen={open} />
          ))}
        </div>
      )}
      {atCapture.length > 0 && (
        <div className="atCapture">
          <h5>Street views from its years here</h5>
          <ul>
            {atCapture.map((i) => (
              <li key={i.asset_id}>
                <button className="mediaChip" onClick={() => open(i.asset_id)}>
                  <MapPinned size={13} aria-hidden /> {atCaptureText(i)}
                  {i.streetview?.angle && <small> · {angleText(i.streetview.angle)}</small>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {gallery}
    </div>
  )
}

/** The building's own pictures for its history: construction, how it looked, and its lot from the air. */
export function HistoryPhotos({ id, title }: { id: string; title: string }) {
  const { open, gallery } = useGallery(id, title)
  const items = historyItems(id)
  if (!items.length) return null
  const pictured = items.filter((i) => !isAerialText(i))
  const aerials = items.filter(isAerialText)
  return (
    <div className="historyPhotos">
      {pictured.length > 0 && (
        <div className="entryPhotos several">
          {pictured.map((i) => (
            <MediaTile key={i.asset_id + i.category} item={i} title={title} onOpen={open} />
          ))}
        </div>
      )}
      {aerials.length > 0 && (
        <ul className="moments aerialRows">
          {aerials.map((i) => (
            <li key={i.asset_id + i.category} className="moment" data-asset-id={i.asset_id} data-display={i.display_class}>
              <span className="momentKind">{dateLead(i.date_label)} · Aerial</span>
              <span>{i.caption}</span>
              <ItemCredit item={i} />
            </li>
          ))}
        </ul>
      )}
      {gallery}
    </div>
  )
}

/** Photographs of East Davis as a street, for the Village page. */
export function StreetscapeStrip() {
  const [start, setStart] = useState<string | null>(null)
  if (!streetscape.length) return null
  return (
    <section className="streetscapeStrip" aria-label="East Davis as a street">
      <h3>Along the street</h3>
      <div className="entryPhotos several">
        {streetscape.map((i) => (
          <MediaTile key={i.asset_id} item={i} title="East Davis Boulevard" onOpen={setStart} />
        ))}
      </div>
      {start !== null && <MediaGallery title="East Davis Boulevard" items={streetscape} start={start} onClose={() => setStart(null)} />}
    </section>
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
export { streetOf }
