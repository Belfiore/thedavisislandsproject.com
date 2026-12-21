import type { Metadata } from 'next'
import Link from 'next/link'
import { MessageSquareQuote, PenLine, Search } from 'lucide-react'
import { StoryTabs } from '@/components/resident-stories/story-tabs'
import { ResidentStoryGrid } from '@/components/resident-stories/cards'
import { backendMode } from '@/resident-stories/config'
import { aboutRecord, placeLinkOptions } from '@/resident-stories/entities'
import { publishedStories, recentPhotos } from '@/resident-stories/queries'
import { CATEGORIES, type Category } from '@/resident-stories/types'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Resident Stories',
  description:
    'Memories of Davis Islands in the words of people who lived, worked and grew up here. Personal recollections, reviewed for privacy, shared alongside our researched Island Stories.',
  alternates: { canonical: '/stories/residents' },
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? ''
const DECADES = Array.from({ length: 11 }, (_, i) => 1920 + i * 10)
const PAGE = 12

export default async function ResidentStories({ searchParams }: Props) {
  const q = await searchParams
  const configured = backendMode() !== 'unconfigured'
  const search = one(q.q).trim().slice(0, 100)
  const decade = DECADES.find((d) => String(d) === one(q.decade))
  const topic = CATEGORIES.find(([k]) => k === one(q.topic))?.[0] as Category | undefined
  const places = placeLinkOptions().slice().sort((a, b) => a.label.localeCompare(b.label))
  const place = places.find((p) => p.entity_id === one(q.place))
  // "All stories about this", from a memories section: the record and every id it answers to.
  const about = place ? undefined : aboutRecord(one(q.about))
  const page = Math.min(20, Math.max(1, Number(one(q.page)) || 1))
  const filtered = !!(search || decade || topic || place || about)

  const [all, featured, results, photos] = await Promise.all([
    publishedStories({ limit: 1 }),
    filtered ? null : publishedStories({ featured: true, limit: 3 }),
    publishedStories({
      search: search || undefined,
      decade,
      category: topic,
      entity: place ? { entity_type: place.entity_type, entity_id: place.entity_id } : undefined,
      entities: about?.refs,
      limit: PAGE * page,
    }),
    filtered ? [] : recentPhotos(12),
  ])
  const none = all.total === 0
  const featuredIds = new Set(featured?.stories.map((s) => s.id))
  const recent = filtered ? results.stories : results.stories.filter((s) => !featuredIds.has(s.id))
  const more = new URLSearchParams({ ...(search ? { q: search } : {}), ...(decade ? { decade: String(decade) } : {}), ...(topic ? { topic } : {}), ...(place ? { place: place.entity_id } : {}), ...(about ? { about: about.option.entity_type + ':' + about.option.entity_id } : {}), page: String(page + 1) })

  return (
    <>
      <StoryTabs current="residents" />
      <section className="rsPage">
        <div className="rsIntro">
          <div>
            <p className="eyebrow">Davis Islands · In their own words</p>
            <h1>Resident Stories</h1>
            <p className="rsLede">
              Memories from people who live here, lived here, or grew up hearing about it. The corner shop, the storm,
              the summer at the pool.
            </p>
            <p className="rsRecollection">
              <MessageSquareQuote size={18} aria-hidden />
              <span>
                Each story is a personal recollection. Editors read every one for privacy and respect, but resident
                stories are not fact-checked like our researched Island Stories.
              </span>
            </p>
          </div>
          {configured && (
            <Link className="rsButton" href="/stories/write">
              <PenLine size={19} aria-hidden /> Share your story
            </Link>
          )}
        </div>

        {none ? (
          <Invitation configured={configured} />
        ) : (
          <>
            {featured && featured.stories.length > 0 && (
              <section className="rsSection" aria-labelledby="rs-featured">
                <h2 id="rs-featured">Featured</h2>
                <ResidentStoryGrid stories={featured.stories} featured label="Featured stories" />
              </section>
            )}

            <section className="rsSection" aria-labelledby="rs-browse">
              <h2 id="rs-browse">{about ? 'Stories about ' + about.option.label : filtered ? 'Find a story' : 'Recent stories'}</h2>
              {about && (
                <p className="rsNote" data-about={about.option.entity_type + ':' + about.option.entity_id} style={{ marginBottom: 18 }}>
                  Every published story linked to this {about.option.entity_type === 'island_story' ? 'Island Story' : about.option.entity_type}.{' '}
                  {about.option.href && (
                    <Link className="rsLinkButton" href={about.option.href}>
                      Back to {about.option.label}
                    </Link>
                  )}
                </p>
              )}
              <form className="rsFilters" method="get" action="/stories/residents" role="search">
                {about && <input type="hidden" name="about" value={about.option.entity_type + ':' + about.option.entity_id} />}
                <label className="rsField rsSearchField">
                  Search the stories
                  <input type="search" name="q" defaultValue={search} placeholder="A street, a shop, a name" maxLength={100} />
                </label>
                <label className="rsField">
                  Decade
                  <select name="decade" defaultValue={decade ?? ''}>
                    <option value="">Any decade</option>
                    {DECADES.map((d) => (
                      <option key={d} value={d}>
                        {d}s
                      </option>
                    ))}
                  </select>
                </label>
                <label className="rsField">
                  Topic
                  <select name="topic" defaultValue={topic ?? ''}>
                    <option value="">Any topic</option>
                    {CATEGORIES.map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="rsField">
                  Place
                  <select name="place" defaultValue={place?.entity_id ?? ''}>
                    <option value="">Any place</option>
                    {places.map((p) => (
                      <option key={p.entity_id} value={p.entity_id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="rsButton">
                  <Search size={18} aria-hidden /> Show stories
                </button>
              </form>
              {filtered && (
                <p className="rsCount" role="status">
                  {results.total === 0 ? 'No stories match yet.' : `${results.total} ${results.total === 1 ? 'story' : 'stories'} found.`}{' '}
                  <Link className="rsLinkButton" href="/stories/residents">
                    Clear filters
                  </Link>
                </p>
              )}
              <div style={{ marginTop: filtered ? 0 : 28 }}>
                <ResidentStoryGrid
                  stories={recent}
                  label={filtered ? 'Matching stories' : 'Recent stories'}
                  empty={
                    filtered ? (
                      <p className="rsNote">Nobody has written about this yet. Perhaps you could be the first?</p>
                    ) : null
                  }
                />
              </div>
              {results.total > recent.length + (filtered ? 0 : featuredIds.size) && page < 20 && (
                <p style={{ marginTop: 30 }}>
                  <Link className="rsQuiet" href={'/stories/residents?' + more.toString()}>
                    Show more stories
                  </Link>
                </p>
              )}
            </section>

            {photos.length > 0 && (
              <section className="rsSection" aria-labelledby="rs-photos">
                <h2 id="rs-photos">Photographs from residents</h2>
                <div className="rsPhotoStrip">
                  {photos.map((p) => (
                    <Link key={p.id} href={'/stories/residents/' + p.storySlug}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.thumb} alt={p.alt} loading="lazy" decoding="async" />
                      <span>{p.caption || p.storyTitle}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </section>
    </>
  )
}

/** Shown while no story is published. A real invitation, never placeholder stories. */
function Invitation({ configured }: { configured: boolean }) {
  return (
    <section className="rsInvite" aria-labelledby="rs-invite">
      <div>
        <p className="eyebrow">Be one of the first</p>
        <h2 id="rs-invite">The first resident stories are still to be written</h2>
        <p>
          The research tells us when the islands were built and who owned what. Only the people who lived here can tell
          us what it was like. Your memory, in your own words, could be among the first stories in this collection.
        </p>
        <ul className="rsIdeas" aria-label="Ideas for a story">
          <li>Growing up on the islands</li>
          <li>A shop in the Village</li>
          <li>A night of a hurricane</li>
          <li>Boats, docks and the seawall</li>
          <li>The pool, the parks, the yacht club</li>
          <li>A house and the people in it</li>
        </ul>
        {configured ? (
          <Link className="rsButton" href="/stories/write">
            <PenLine size={19} aria-hidden /> Share your story
          </Link>
        ) : (
          <p className="rsNote">Story sharing opens soon. Reading the researched Island Stories is open now.</p>
        )}
      </div>
      <ol aria-label="How it works">
        <li>
          <span>
            <strong>Write it your way</strong>A few paragraphs is plenty. Your draft saves as you go.
          </span>
        </li>
        <li>
          <span>
            <strong>Add photos if you have them</strong>Location data is removed before anything is shown.
          </span>
        </li>
        <li>
          <span>
            <strong>An editor reads it</strong>We check for privacy and respect, then publish it with your first name and
            last initial, or a pen name.
          </span>
        </li>
        <li>
          <span>
            <strong>Change your mind any time</strong>Edit your story or take it down from My stories.{' '}
            <Link className="rsLinkButton" href="/stories/residents/guidelines">
              Read the guidelines
            </Link>
          </span>
        </li>
      </ol>
    </section>
  )
}
