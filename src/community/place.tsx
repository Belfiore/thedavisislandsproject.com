'use client'
import Link from 'next/link'
import { ArrowUpRight, Feather, MessageCircle, History } from 'lucide-react'
import { places, mapUrl, bay } from '@/content/records'
import { EvidenceList } from '@/components/evidence'
import type { PublicMemory } from './types'
import { useCollection, useLocalEdition } from './client'
import './community.css'

export function PlaceHistory({ placeId }: { placeId: string }) {
  const p = places.find((p) => p.id === placeId)!
  const local = useLocalEdition()
  return (
    <>
      <section className="chronology">
        <h2>Research record</h2>
        <EvidenceList ids={p.sections} />
        {!p.sections.length && (
          <p>Unknown · No historical claims have been released for this location.</p>
        )}
        {p === bay && (
          <Link className="more textlink" href={mapUrl(p, 1952)}>
            View the 1952 record in the atlas <ArrowUpRight size={15} />
          </Link>
        )}
        {local && (
          <Link className="secondary" href={'/community?place=' + p.slug + '&kind=correction'}>
            <History size={17} />
            Suggest a correction
          </Link>
        )}
      </section>
      {local && <Memories p={p} />}
    </>
  )
}
// Asked for only in the local edition, so a public place page sends no request for memories.
function Memories({ p }: { p: (typeof places)[number] }) {
  const { data, problem, refresh } = useCollection<{ items: PublicMemory[] }>(
    'public&place=' + p.id,
  )
  return (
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
                  Personal recollection · Unverified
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
  )
}
