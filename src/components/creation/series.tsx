// The Creation & Land Boom series: the chapter rail, the reading blocks, the quiet evidence callouts
// and the per-chapter Sources & Evidence drawer. Server components; the photographs and the timeline
// are the only parts that need scripts.
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react'
import {
  acreage,
  chapterHref,
  chapterRefs,
  chapters,
  evidenceText,
  eventDate,
  photo,
  series,
  seriesClaim,
  seriesConflict,
  seriesSource,
  timeline,
  type Block,
  type Chapter,
  type Ref,
} from '@/content/creation'
import { SeriesFigure } from './photos'

/** The featured card at the top of /stories/island. */
export function SeriesCard() {
  const lead = photo('ast-9901')
  return (
    <article className="seriesCard" aria-labelledby="series-card-title">
      <div className="seriesCardText">
        <p className="eyebrow">A series in six chapters · {series.years}</p>
        <h2 id="series-card-title">
          <Link href={series.href}>{series.title}</Link>
        </h2>
        <p className="seriesCardDeck">{series.deck}</p>
        <ol className="seriesCardChapters">
          {chapters.map((c) => (
            <li key={c.slug}>
              <Link href={chapterHref(c)}>
                <span className="num">{c.n}</span> {c.title}
              </Link>
            </li>
          ))}
        </ol>
        <Link className="primary" href={chapterHref(chapters[0])}>
          Start with chapter 1 <ArrowRight size={18} aria-hidden />
        </Link>
      </div>
      <figure className="seriesCardFigure">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={lead.src} alt={lead.alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
        <figcaption>
          Grassy Island and Depot Key before the dredges. {lead.creator} · {lead.rightsLabel} · {lead.id}
        </figcaption>
      </figure>
    </article>
  )
}

/** The top progress rail: six steps, the ones read, the one open, the ones ahead. */
export function ChapterRail({ current }: { current?: Chapter }) {
  return (
    <nav className="chapterRail" aria-label="Chapters in this series">
      <Link href={series.href} className="railSeries">
        {series.title}
      </Link>
      <ol>
        {chapters.map((c) => {
          const state = !current ? 'ahead' : c.n < current.n ? 'done' : c.n === current.n ? 'here' : 'ahead'
          return (
            <li key={c.slug} data-state={state}>
              <Link href={chapterHref(c)} aria-current={state === 'here' ? 'page' : undefined}>
                <span className="railBar" aria-hidden />
                <span className="railLabel">
                  <span className="num">{c.n}</span>
                  <span className="railTitle">{c.title}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
      {current && (
        <p className="railCount">
          Chapter {current.n} of {chapters.length}
        </p>
      )}
    </nav>
  )
}

export function ChapterNav({ chapter }: { chapter: Chapter }) {
  const prev = chapters[chapter.n - 2]
  const next = chapters[chapter.n]
  return (
    <nav className="chapterNav" aria-label="Previous and next chapter">
      {prev ? (
        <Link href={chapterHref(prev)} rel="prev" className="prevChapter">
          <span className="eyebrow">
            <ArrowLeft size={14} aria-hidden /> Chapter {prev.n}
          </span>
          {prev.title}
        </Link>
      ) : (
        <Link href={series.href} className="prevChapter">
          <span className="eyebrow">
            <ArrowLeft size={14} aria-hidden /> The series
          </span>
          {series.title}
        </Link>
      )}
      {next ? (
        <Link href={chapterHref(next)} rel="next" className="nextChapter">
          <span className="eyebrow">
            Chapter {next.n} <ArrowRight size={14} aria-hidden />
          </span>
          {next.title}
        </Link>
      ) : (
        <Link href="/stories/island" className="nextChapter">
          <span className="eyebrow">
            More island stories <ArrowRight size={14} aria-hidden />
          </span>
          Island Stories
        </Link>
      )}
    </nav>
  )
}

/** The ids behind a passage, small and quiet, each a link into the chapter's evidence drawer. */
function Refs({ ids }: { ids: Ref[] }) {
  const shown = ids.filter((id) => !id.startsWith('ast-'))
  if (!shown.length) return null
  return (
    <p className="seriesRefs">
      <span className="visuallyHidden">Evidence: </span>
      {shown.map((id, i) => (
        <span key={id}>
          {i > 0 && ' · '}
          <a href={'#ev-' + id}>{id}</a>
        </span>
      ))}
    </p>
  )
}

function Lead({ chapter }: { chapter: Chapter }) {
  const many = chapter.lead.length
  return (
    <div className={'seriesLead count' + Math.min(many, 3)}>
      {chapter.lead.map((id, i) => (
        <SeriesFigure key={id} id={id} eager={i < 2} size={many > 2 ? 'tile' : 'wide'} />
      ))}
    </div>
  )
}

function Acreage() {
  const max = 900
  return (
    <figure className="acreage" aria-labelledby="acreage-title">
      <figcaption>
        <p className="eyebrow">Acreage comparison</p>
        <h3 id="acreage-title">How big is Davis Islands?</h3>
        <p>Seven figures from charts, courts, maps and the web. Bars share one scale, from 0 to 900 acres.</p>
      </figcaption>
      <table>
        <thead>
          <tr>
            <th scope="col">Source</th>
            <th scope="col" className="num">
              Acres
            </th>
            <th scope="col" className="barCol">
              <span className="visuallyHidden">Scale</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {acreage.map((row) => (
            <tr key={row.label} data-evidence={row.evidence} data-acres={row.acres}>
              <th scope="row">
                <span className="acreLabel">{row.label}</span>
                <span className="acreBasis">
                  {row.basis} ·{' '}
                  <span className={'tlBadge evidence ' + row.evidence}>{evidenceText[row.evidence]}</span>{' '}
                  <a href={'#ev-' + row.refs[0]} className="acreRef">
                    {row.refs.join(', ')}
                  </a>
                </span>
              </th>
              <td className="num">{row.shown}</td>
              <td className="barCol" aria-hidden>
                <span className="acreBar" style={{ width: (row.acres / max) * 100 + '%' }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="acreNote">
        The 1927 plan figure carries a georeferencing tolerance of plus or minus 50 acres. The modern shoreline
        includes later airport and seawall work. The 875 figure is outlined, not filled: no survey behind it has
        been found.
      </p>
    </figure>
  )
}

function BlockView({ block, index }: { block: Block; index: number }) {
  switch (block.kind) {
    case 'text':
      return (
        <section className="seriesText" data-refs={block.refs.join(' ')}>
          {block.heading && <h2>{block.heading}</h2>}
          {block.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <Refs ids={block.refs} />
        </section>
      )
    case 'figure':
      return (
        <div className={'seriesInline count' + Math.min(block.photos.length, 2)}>
          {block.photos.map((id) => (
            <SeriesFigure key={id} id={id} />
          ))}
        </div>
      )
    case 'quote':
      return (
        <figure className="seriesQuote" data-refs={block.refs.join(' ')}>
          <blockquote>
            <p>{block.text}</p>
          </blockquote>
          <figcaption>
            {block.source} <Refs ids={block.refs} />
          </figcaption>
        </figure>
      )
    case 'myth':
      return (
        <details className="mythRecord" data-refs={block.refs.join(' ')}>
          <summary>
            <span className="mrRow">
              <span className="pill myth">Myth</span>
              <span className="mrText myth">{block.myth}</span>
            </span>
            <span className="mrRow">
              <span className="pill record">Record</span>
              <span className="mrText">{block.record}</span>
            </span>
            <ChevronDown className="mrChevron" size={18} aria-hidden />
          </summary>
          <div className="mrBody">
            {block.body.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {block.link && (
              <Link className="textlink" href={block.link.href}>
                {block.link.label}
              </Link>
            )}
            <Refs ids={block.refs} />
          </div>
        </details>
      )
    case 'accounts':
      return (
        <section className="accounts" aria-labelledby={'accounts-' + index} data-refs={block.refs.join(' ')}>
          <p className="eyebrow">Accounts differ · kept side by side</p>
          <h2 id={'accounts-' + index}>{block.heading}</h2>
          <p>{block.intro}</p>
          {block.groups.map((g) => (
            <div key={g.label} className="accountGroup">
              <h3>{g.label}</h3>
              <ul className={'accountCards n' + g.accounts.length}>
                {g.accounts.map((a) => (
                  <li key={a.who + a.text}>
                    <strong>{a.who}</strong>
                    <span>{a.text}</span>
                    <Refs ids={a.refs} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="accountsNote">{block.note}</p>
          <Refs ids={block.refs} />
        </section>
      )
    case 'figures':
      return (
        <section className="seriesFigures" aria-label={block.heading} data-refs={block.refs.join(' ')}>
          <h3>{block.heading}</h3>
          <dl>
            {block.items.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
          <p>{block.note}</p>
          <Refs ids={block.refs} />
        </section>
      )
    case 'acreage':
      return <Acreage />
  }
}

export function ChapterBody({ chapter }: { chapter: Chapter }) {
  return (
    <>
      <Lead chapter={chapter} />
      <div className="seriesBody">
        {chapter.blocks.map((b, i) => (
          <BlockView key={i} block={b} index={i} />
        ))}
        {chapter.related && (
          <ul className="seriesRelated" aria-label="Related stories">
            {chapter.related.map((r) => (
              <li key={r.href}>
                <Link className="textlink" href={r.href}>
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

/** Everything a chapter rests on, by id: claims, conflicts, events, sources and photograph rights. */
export function SourcesDrawer({ chapter }: { chapter: Chapter }) {
  const refs = chapterRefs(chapter)
  return (
    <details className="sourcesDrawer" id="sources">
      <summary>
        <span>
          <strong>Sources &amp; Evidence</strong>
          <span className="drawerCount">
            {[
              [refs.claims.length, 'claim'],
              [refs.conflicts.length, 'conflict'],
              [refs.sources.length, 'source'],
              [refs.photos.length, 'photograph'],
            ]
              .map(([n, word]) => `${n} ${word}${n === 1 ? '' : 's'}`)
              .join(' · ')}
          </span>
        </span>
        <ChevronDown className="mrChevron" size={18} aria-hidden />
      </summary>
      <div className="drawerBody">
        <p className="drawerIntro">
          Each claim is quoted as research recorded it, with its evidence class. Conflicts keep every side.
        </p>
        <h3>Claims</h3>
        <ul className="drawerList">
          {refs.claims.map((id) => {
            const c = seriesClaim(id)
            return (
              <li key={id} id={'ev-' + id} data-claim-id={id} data-evidence={c.evidence_class}>
                <span className="drawerHead">
                  <code>{id}</code>
                  <span className={'tlBadge evidence ' + c.evidence_class}>{evidenceText[c.evidence_class]}</span>
                </span>
                <span className="drawerValue">{c.value}</span>
                {c.citation && <span className="drawerCitation">{c.citation}</span>}
                <span className="drawerSources">
                  {c.source_refs.map((s) => (
                    <a key={s} href={'#ev-' + s} data-source-id={s}>
                      {s}
                    </a>
                  ))}
                </span>
              </li>
            )
          })}
        </ul>
        {refs.conflicts.length > 0 && (
          <>
            <h3>Conflicts</h3>
            <ul className="drawerList">
              {refs.conflicts.map((id) => {
                const c = seriesConflict(id)
                return (
                  <li key={id} id={'ev-' + id} data-conflict-id={id}>
                    <span className="drawerHead">
                      <code>{id}</code> <strong>{c.title}</strong>
                    </span>
                    <span className="drawerValue">
                      <b>Sides.</b> {c.sides}
                    </span>
                    {c.reason && (
                      <span className="drawerCitation">
                        <b>Possible reason.</b> {c.reason}
                      </span>
                    )}
                    {c.status && (
                      <span className="drawerCitation">
                        <b>Status.</b> {c.status}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}
        {refs.events.length > 0 && (
          <>
            <h3>Events</h3>
            <ul className="drawerList compact">
              {refs.events.map((id) => {
                const e = timeline.find((t) => t.id === id)!
                return (
                  <li key={id} id={'ev-' + id} data-event-id={id}>
                    <code>{id}</code> {eventDate(e.start, e.end, e.precision)} · {e.title}
                  </li>
                )
              })}
            </ul>
          </>
        )}
        <h3>Sources</h3>
        <ul className="drawerList compact">
          {refs.sources.map((id) => {
            const s = seriesSource(id)
            return (
              <li key={id} id={'ev-' + id} data-source-id={id}>
                <code>{id}</code>{' '}
                <a href={s.href} target={s.href.startsWith('/') ? undefined : '_blank'} rel="noreferrer">
                  {s.title} <ArrowUpRight size={12} aria-hidden />
                </a>
                {s.repository && <small> · {s.repository}</small>}
              </li>
            )
          })}
        </ul>
        <h3>Photographs and rights</h3>
        <ul className="drawerList compact">
          {refs.photos.map((id) => {
            const p = photo(id)
            return (
              <li key={id} data-asset={id}>
                <code>{id}</code> {p.title}. {p.creator}, {p.date}. {p.repository}.{' '}
                {p.license ? (
                  <a href={p.license} target="_blank" rel="license noreferrer">
                    {p.rightsLabel}
                  </a>
                ) : (
                  p.rightsLabel
                )}
                .{' '}
                <a href={p.page} target="_blank" rel="noreferrer">
                  Original <ArrowUpRight size={12} aria-hidden />
                </a>
              </li>
            )
          })}
        </ul>
      </div>
    </details>
  )
}
