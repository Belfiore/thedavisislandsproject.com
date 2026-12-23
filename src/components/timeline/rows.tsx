// Server only. The compact rows the legend adds between the main cards: one line of kind and date,
// the title linked to the record that has the full account and its sources, and for three of them a
// small photograph with its credit directly under it. Neighbors' memories are rows too, with the
// story's own title, byline and date label exactly as published. A row carries its evidence word as
// data (data-evidence), not as text: a memory's is always Recollection.
//
// The legend's CSS hides every row until its kind is switched on (timeline.css), and shows a row the
// address names (:target, then data-shown once the scripts run) whatever is switched on.
import type { ReactNode } from 'react'
import Link from 'next/link'
import { fullResolution } from '@/components/viewer/full-resolution'
import type { Mark, TimelineRow } from '@/content/timeline'
import { machineDate } from './card'
import type { MemoryRow } from './memories'

/** A kind's mark: a shape beside its word, never colour alone. Decorative, so hidden from assistive tech. */
export function MarkShape({ mark }: { mark: Mark }) {
  return <span className="tmMark" data-mark={mark} aria-hidden="true" />
}

export function ResearchRow({ r, kind, mark }: { r: TimelineRow; kind: string; mark: Mark }) {
  return (
    <li
      id={r.id}
      data-row
      data-category={r.category}
      data-evidence={r.evidence}
      className="tmRow"
    >
      <MarkShape mark={mark} />
      <div className="tmRowText">
        <p className="tmRowMeta">
          <span className="tmRowKind">{kind}</span>
          <time dateTime={machineDate(r.when)}>{r.when.text}</time>
        </p>
        <p className="tmRowTitle">
          <Link href={r.href} prefetch={false} data-row-link>
            {r.title}
          </Link>
        </p>
      </div>
      {r.thumb && (
        <figure className="tmRowFig">
          <Thumb width={r.thumb.width} height={r.thumb.height}>
            <a href={fullResolution(r.thumb.src) ?? r.thumb.src} data-photo-open={r.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={r.thumb.src}
                alt={r.thumb.alt}
                width={r.thumb.width}
                height={r.thumb.height}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
              />
            </a>
          </Thumb>
          <figcaption className="tmRowCredit">Photo: {r.thumb.credit}</figcaption>
        </figure>
      )}
    </li>
  )
}

/**
 * A row's small photograph, in a box of the photograph's own shape: nothing moves when it loads, or
 * when it fails (viewer.tsx marks the box data-failed). A failed photograph and its link leave the
 * box, which then says so; the credit under it stays.
 */
function Thumb({
  width,
  height,
  children,
}: {
  width: number
  height: number
  children: ReactNode
}) {
  return (
    <span className="tmThumb" data-thumb style={{ aspectRatio: `${width} / ${height}` }}>
      {children}
      <span className="tmThumbMissing">Photograph unavailable</span>
    </span>
  )
}

export function MemoryItem({ r, kind }: { r: MemoryRow; kind: string }) {
  return (
    <li
      id={'memory-' + r.slug}
      data-row
      data-category="memories"
      data-evidence="Recollection"
      data-story-slug={r.slug}
      className="tmRow"
    >
      <MarkShape mark="dot-hollow" />
      <div className="tmRowText">
        <p className="tmRowMeta">
          <span className="tmRowKind">{kind}</span>
          <time dateTime={r.dateStart ?? undefined}>{r.dateLabel}</time>
        </p>
        <p className="tmRowTitle">
          <Link href={'/stories/residents/' + r.slug} prefetch={false} data-row-link>
            {r.title}
          </Link>
        </p>
        <p className="tmRowBy">
          {r.isFamilyStory ? 'Family story from ' : 'By '}
          {r.byline}
        </p>
      </div>
      {r.cover && <Cover cover={r.cover} />}
    </li>
  )
}

/** A story's cover, small and whole, with its credit under it. Without its size on record it sits in a 4:3 box. */
function Cover({ cover }: { cover: NonNullable<MemoryRow['cover']> }) {
  const sized = !!cover.width && !!cover.height
  const width = sized ? cover.width! : 640
  const height = sized ? cover.height! : 480
  return (
    <figure className="tmRowFig">
      <Thumb width={width} height={height}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={cover.thumb}
          alt={cover.alt}
          width={width}
          height={height}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
        />
      </Thumb>
      {cover.attribution && (
        <figcaption className="tmRowCredit">Photo: {cover.attribution}</figcaption>
      )}
    </figure>
  )
}
