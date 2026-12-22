// Server only. The compact rows the legend adds between the main cards: one line of kind, date and
// evidence word, the title linked to the record that has the full account, and for three of them a
// small photograph with its credit. Neighbors' memories are rows too, always labelled Recollection,
// with the story's own title, byline and date label exactly as published.
//
// The legend's CSS hides every row until its kind is switched on (timeline.css), and shows a row the
// address names (:target) whatever is switched on.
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
    <li id={r.id} data-row data-category={r.category} className="tmRow">
      <MarkShape mark={mark} />
      <div className="tmRowText">
        <p className="tmRowMeta">
          <span className="tmRowKind">{kind}</span>
          <time dateTime={machineDate(r.when)}>{r.when.text}</time>
          <span data-evidence>{r.evidence}</span>
        </p>
        <p className="tmRowTitle">
          <Link href={r.href} prefetch={false} data-row-link>
            {r.title}
          </Link>
        </p>
        {r.thumb && <p className="tmRowCredit">Photo: {r.thumb.credit}</p>}
      </div>
      {r.thumb && (
        <a
          className="tmThumb"
          href={fullResolution(r.thumb.src) ?? r.thumb.src}
          data-photo-open={r.id}
          data-thumb
        >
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
      )}
    </li>
  )
}

export function MemoryItem({ r, kind }: { r: MemoryRow; kind: string }) {
  return (
    <li
      id={'memory-' + r.slug}
      data-row
      data-category="memories"
      data-story-slug={r.slug}
      className="tmRow"
    >
      <MarkShape mark="dot-hollow" />
      <div className="tmRowText">
        <p className="tmRowMeta">
          <span className="tmRowKind">{kind}</span>
          <time dateTime={r.dateStart ?? undefined}>{r.dateLabel}</time>
          <span data-evidence>Recollection</span>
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
        {r.cover?.attribution && <p className="tmRowCredit">Photo: {r.cover.attribution}</p>}
      </div>
      {r.cover && <Cover cover={r.cover} />}
    </li>
  )
}

/** A story's cover, small and whole. Without its size on record it sits in a 4:3 box, so nothing moves. */
function Cover({ cover }: { cover: NonNullable<MemoryRow['cover']> }) {
  const sized = !!cover.width && !!cover.height
  return (
    <span className="tmThumb" data-thumb>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={cover.thumb}
        alt={cover.alt}
        width={sized ? cover.width! : 640}
        height={sized ? cover.height! : 480}
        style={sized ? undefined : { aspectRatio: '4 / 3' }}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
    </span>
  )
}
