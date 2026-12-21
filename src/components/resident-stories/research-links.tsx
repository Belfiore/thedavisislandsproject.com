// Server. Under a resident story: the researched Island Stories it is connected to, so a reader can
// go from a memory into the history and back. Only links an editor approved count: a story linked
// to an essay, or to a place that has an essay. Nothing is matched by words in the text.
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { chapterHref, chapters, series } from '@/content/creation'
import { chapterHref as interwarHref, chapters as interwarChapters, series as interwar } from '@/content/interwar'
import { chapterHref as afterHref, chapters as afterChapters, series as afterSeries } from '@/content/after-1945'
import { directory } from '@/content/directory'
import { stories } from '@/content/stories'
import { refsForEntry } from '@/resident-stories/entity-refs'
import type { PublicLink } from '@/resident-stories/types'

type Item = { key: string; href: string; title: string; topic: string; deck: string }
const key = (type: string, id: string) => type + ':' + id

export function researchFor(links: PublicLink[]): Item[] {
  const linked = new Set(links.map((l) => key(l.entity_type, l.entity_id)))
  const out: Item[] = []
  const add = (item: Item) => !out.some((i) => i.key === item.key) && out.push(item)
  for (const l of links) {
    if (l.entity_type !== 'island_story') continue
    const essay = stories.find((s) => s.slug === l.entity_id)
    if (essay) add({ key: essay.slug, href: '/stories/' + essay.slug, title: essay.title, topic: essay.topic, deck: essay.deck })
    const chapter = chapters.find((c) => `${series.slug}/${c.slug}` === l.entity_id)
    if (chapter)
      add({ key: l.entity_id, href: chapterHref(chapter), title: chapter.title, topic: `${series.title} · Chapter ${chapter.n}`, deck: chapter.deck })
    const interwarChapter = interwarChapters.find((c) => `${interwar.slug}/${c.slug}` === l.entity_id)
    if (interwarChapter)
      add({
        key: l.entity_id,
        href: interwarHref(interwarChapter),
        title: interwarChapter.title,
        topic: `${interwar.title} · Chapter ${interwarChapter.n}`,
        deck: interwarChapter.deck,
      })
    const afterChapter = afterChapters.find((c) => `${afterSeries.slug}/${c.slug}` === l.entity_id)
    if (afterChapter)
      add({
        key: l.entity_id,
        href: afterHref(afterChapter),
        title: afterChapter.title,
        topic: `${afterSeries.title} · Chapter ${afterChapter.n}`,
        deck: afterChapter.deck,
      })
  }
  // An essay about a place the story is linked to.
  for (const essay of stories) {
    if (!essay.place) continue
    const entry = directory.find((e) => e.place === essay.place)
    if (entry && refsForEntry(entry).some((r) => linked.has(key(r.entity_type, r.entity_id))))
      add({ key: essay.slug, href: '/stories/' + essay.slug, title: essay.title, topic: essay.topic, deck: essay.deck })
  }
  return out.slice(0, 4)
}

export function ResearchForStory({ links }: { links: PublicLink[] }) {
  const items = researchFor(links)
  if (!items.length) return null
  return (
    <section className="rsResearch" aria-labelledby="rs-research">
      <p className="rsLabel rsLabelResearch">From the research</p>
      <h2 id="rs-research">The history behind this memory</h2>
      <ul>
        {items.map((i) => (
          <li key={i.key}>
            <span className="eyebrow">Island Story · {i.topic}</span>
            <h3>
              <Link href={i.href}>{i.title}</Link>
            </h3>
            <p>{i.deck}</p>
            <span className="rsResearchMore" aria-hidden="true">
              Read the history <ArrowRight size={15} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
