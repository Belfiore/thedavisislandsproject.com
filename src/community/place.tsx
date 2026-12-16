'use client'
import Link from 'next/link'
import { ArrowUpRight, Feather, MessageCircle, History } from 'lucide-react'
import { mapUrl, places, sources, yearStops, recordAt } from '@/content/records'
import type { PublicMemory, Revision } from './types'
import { useCollection } from './client'
import './community.css'

type Listing = { items: PublicMemory[]; revisions: Omit<Revision, 'reason'>[] }

export function PlaceHistory({ placeId }: { placeId: string }) {
  const p = places.find((p) => p.id === placeId)!
  const { data, problem, refresh } = useCollection<Listing>('public&place=' + p.id)
  return (
    <>
      <section className="chronology">
        <h2>Key dates</h2>
        {p.dates.map(([date, text, source, id, photo]) => {
          const edits = data?.revisions.filter((r) => r.eventId === id) ?? []
          const current = edits[0]
          const year = Number(date)
          return (
            <div className="dateRow" key={id}>
              <strong>{current?.date ?? date}</strong>
              <div>
                {current?.text ?? text}
                <div className="dateLinks">
                  <a
                    className="inlineSource"
                    href={current?.source ?? sources[source][1]}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {current ? 'Revised entry · Source' : 'Source'} <ArrowUpRight size={13} />
                  </a>
                  {!current && yearStops.includes(year) && recordAt(p, year) && (
                    <Link
                      className="inlineSource"
                      href={mapUrl(p, year) + (photo ? '&photo=' + photo : '')}
                    >
                      View {year} in the atlas <ArrowUpRight size={13} />
                    </Link>
                  )}
                </div>
                {current && (
                  <details className="earlier">
                    <summary>Earlier versions</summary>
                    {edits.slice(1).map((r) => (
                      <p key={r.id}>
                        {r.date} · {r.text}{' '}
                        <a className="textlink" href={r.source}>
                          Source
                        </a>
                      </p>
                    ))}
                    <p>
                      {date} · {text}{' '}
                      <a className="textlink" href={sources[source][1]}>
                        Original source
                      </a>
                    </p>
                  </details>
                )}
              </div>
            </div>
          )
        })}
        {problem?.status !== 403 && (
          <Link className="secondary" href={'/community?place=' + p.slug + '&kind=correction'}>
            <History size={17} />
            Suggest a correction
          </Link>
        )}
      </section>
      {problem?.status !== 403 && (
        <section className="voices" id="memories">
          <div>
            <p className="eyebrow">Community archive</p>
            <h2>Memories of this place</h2>
          </div>
          <Link className="primary" href={'/community?place=' + p.slug}>
            <Feather size={18} />
            Share a memory
          </Link>
          <div className="memories">
            {problem ? (
              <p role="status">
                {problem.message}{' '}
                <button className="textlink" onClick={refresh}>
                  Retry
                </button>
              </p>
            ) : data ? (
              data.items.length ? (
                data.items.map((m) => (
                  <figure key={m.id}>
                    <p className="eyebrow">
                      <MessageCircle size={15} />
                      Personal recollection
                    </p>
                    <blockquote>{m.body}</blockquote>
                    <figcaption>
                      {m.byline || 'Anonymous'}
                      {m.when && ' · ' + m.when}
                    </figcaption>
                  </figure>
                ))
              ) : (
                <p>No memories have been published here yet. What do you remember?</p>
              )
            ) : (
              <p>Looking for memories…</p>
            )}
          </div>
        </section>
      )}
    </>
  )
}
