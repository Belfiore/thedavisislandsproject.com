// Server only. The island timeline (/timeline): the page's whole body, rendered on the server so it
// reads and filters without scripts.
//
// Six numbered parts (eras), each a band with its name, its dates and a short introduction, and inside
// each its main events in one column on a spine. The list of the parts, with the events of the part
// being read inside it, is the page's one menu. The legend adds compact rows between them, by
// kind, through CSS: each kind's checkbox shows its rows (.timeline:has(#show-storms:checked) ...),
// and a short inline script sets the boxes from ?show= before the first paint. The client islands
// (controls.tsx, viewer.tsx, and the Share and Save buttons) add the rest. Neighbors' memories arrive
// from the page as published Resident Stories; nothing else here is read at request time.
import '@/components/gallery/gallery.css'
import './timeline.css'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { fullResolution } from '@/components/viewer/full-resolution'
import {
  categories,
  categoryOrder,
  milestones,
  rows,
  timelineData,
  timelineEras,
  type CategoryKey,
  type EraKey,
} from '@/content/timeline'
import { Card, photoKey, photosOf, ViewerCaption } from './card'
import { EraRail, LegendDock, PhoneBar, type EraLabel } from './controls'
import { memoryEra, type Memories } from './memories'
import { MarkShape, MemoryItem, ResearchRow } from './rows'
import { TimelineViewer, type ViewerPhoto } from './viewer'

const category = (key: 'main' | CategoryKey) => {
  const c = categories.find((x) => x.key === key)
  if (!c) throw new Error('Unknown timeline category ' + key)
  return c
}

// Before the first paint: tick the boxes the address names (?show=storms,village), and mark the
// legend as set (window.__tmLegend). It runs only on a full page load; after a move inside the app
// LegendDock reads the address itself.
const applyShow = `(function(){try{var l=document.querySelector('[data-legend]');if(!l)return;window.__tmLegend=l;var m=/[?&]show=([^&#]*)/.exec(location.search),s=m?m[1].replace(/\\+/g,' '):'';try{s=decodeURIComponent(s)}catch(e){}var v=','+s.replace(/\\s+/g,'')+',',b=l.querySelectorAll('input[name="show"]');for(var i=0;i<b.length;i++)b[i].checked=v.indexOf(','+b[i].value+',')>-1}catch(e){}})()`

// Until the page's scripts run (LegendDock marks the root data-js), the phone bar's buttons work
// through this small stand-in, so a tap is never lost, and a phone still has its legend if the
// scripts never arrive. Show opens the legend as its sheet and Done, Escape or a tap beside the sheet
// closes it; the era button shows the list of parts (#eras, the rail) at the top of the page. It stops the tap there, so React
// never replays it. While the sheet is open the rest of the page is inert, as its aria-modal says and
// as behaviour.ts inertBeside does later: each sibling of the sheet and of its ancestors, marked
// data-tm-inert so that closing, or LegendDock taking over, gives back only these. The era button is
// inert with the rest, so a tap on it lands beside the sheet and only closes it; in a browser without
// inert the tap reaches the button, which closes the sheet before it shows the list. From data-js
// on it does nothing, and LegendDock keeps a sheet it opened (or, on a window grown wide in the
// meantime, closes it).
const standIn = `(function(){var r=document.querySelector('[data-timeline]'),d=r&&r.querySelector('.tmDock'),s=r&&r.querySelector('[data-show-button]');if(!d||!s)return;var a={'data-sheet':'open',role:'dialog','aria-modal':'true','aria-labelledby':'tm-legend-title'};function early(){return r.isConnected&&!r.hasAttribute('data-js')}function set(o){for(var k in a)o?d.setAttribute(k,a[k]):d.removeAttribute(k);s.setAttribute('aria-expanded',o?'true':'false');for(var m=document.querySelectorAll('[data-tm-inert]'),j=0;j<m.length;j++){m[j].removeAttribute('inert');m[j].removeAttribute('data-tm-inert')}if(o)for(var p=d;p.parentElement&&p!==document.body;p=p.parentElement)for(var c=p.parentElement.firstElementChild;c;c=c.nextElementSibling)if(c!==p&&!c.hasAttribute('inert')&&!/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|LINK|META)$/.test(c.tagName)){c.setAttribute('inert','');c.setAttribute('data-tm-inert','')}}function close(){set(false);s.focus()}addEventListener('click',function(e){var t=e.target;if(!early()||!(t instanceof Element))return;var o=d.hasAttribute('data-sheet');if(t.closest('[data-show-button]')){e.stopPropagation();if(o)close();else{set(true);var i=d.querySelector('input');i&&i.focus()}}else if(t.closest('.tmBarEra')){e.stopPropagation();o&&set(false);var n=document.getElementById('eras'),l=n&&n.querySelector('a');n&&(n.setAttribute('data-early',''),n.scrollIntoView());l&&l.focus({preventScroll:true})}else if(o&&(t.closest('.tmDone')||!d.contains(t))){e.stopPropagation();e.preventDefault();close()}},true);addEventListener('keydown',function(e){if(early()&&e.key==='Escape'&&d.hasAttribute('data-sheet')){e.preventDefault();close()}},true)})()`

// Without scripts there is no phone bar, no pill and no sheet: the legend sits in the page, above the
// first part on a phone or tablet and at the top right of the column on a wide window. The list of
// parts shows every event, since nothing can tell it which part is being read.
const noScript = `.tmPhoneBar,.tmPill,.tmDone,.tmScrim{display:none!important}.tmRail .tmRailEvents{display:block!important}
@media not all and (min-width:1100px){.tmRail{display:block!important}.tmDock{position:static!important;transform:none!important;visibility:visible!important;max-height:none!important;overflow:visible!important;box-shadow:none!important;border-radius:0!important;padding:0!important;margin:0 0 4vh!important;background:none!important}.tmLegendBox{border:1px solid var(--line);border-radius:12px;padding:16px 18px}}`

function Legend({ memories }: { memories: Memories }) {
  const counts = (key: CategoryKey) =>
    key === 'memories' ? memories.rows.length : rows.filter((r) => r.category === key).length
  const main = category('main')
  return (
    <fieldset data-legend className="tmLegend">
      <legend id="tm-legend-title">Show more events</legend>
      <ul className="tmKinds">
        <li className="tmKind tmKindMain">
          <span className="tmKindBox" aria-hidden="true" />
          <span className="tmKindLabel">
            <MarkShape mark={main.mark} />
            <span className="tmKindName">{main.name}</span>
            <span className="tmKindCount">{milestones.length}</span>
          </span>
        </li>
        {categoryOrder.map((key) => {
          const c = category(key)
          if (key === 'memories' && (!memories.available || memories.rows.length === 0))
            return (
              <li key={key} className="tmKind tmKindOff">
                <span className="tmKindBox" aria-hidden="true" />
                <span className="tmKindLabel">
                  <MarkShape mark={c.mark} />
                  <span className="tmKindName">{c.name}</span>
                </span>
                <span className="tmKindNote">
                  {memories.available
                    ? 'No dated resident stories yet.'
                    : 'Resident stories are not available right now.'}
                </span>
              </li>
            )
          return (
            <li key={key} className="tmKind">
              <input
                type="checkbox"
                id={'show-' + key}
                name="show"
                value={key}
                autoComplete="off"
              />
              <label htmlFor={'show-' + key} className="tmKindLabel">
                <MarkShape mark={c.mark} />
                <span className="tmKindName">{c.name}</span>
                <span className="tmKindCount" data-count>
                  {counts(key)}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
      <a href="/timeline" data-reset className="tmReset">
        Reset
      </a>
    </fieldset>
  )
}

type Item = { sort: string; rank: number; node: ReactNode }

/**
 * The card that closes the page. "Davis Islands today" describes the present, so rows and memories
 * dated inside its span (July 2025 to April 2026) come before it, and the closing block follows it.
 */
const CLOSING_CARD = 'today'

/**
 * Cards, rows and memories in each era, by date; on the same day the card first, then the legend's
 * order. The closing card comes last whatever is switched on.
 */
function itemsByEra(memories: Memories) {
  const byEra = new Map<EraKey, Item[]>(timelineEras.map((e) => [e.key, []]))
  const add = (era: EraKey, item: Item) => byEra.get(era)?.push(item)
  const rank = (key: CategoryKey) => 1 + categoryOrder.indexOf(key)
  milestones.forEach((m) => {
    const own = milestones.filter((x) => x.era === m.era)
    add(m.era, {
      // U+FFFF sorts after every date.
      sort: m.slug === CLOSING_CARD ? '\uffff' : m.when.sortKey,
      rank: 0,
      node: (
        <li key={m.slug} className="tmCardItem">
          <Card m={m} place={own.indexOf(m) + 1} of={own.length} />
        </li>
      ),
    })
  })
  for (const r of rows) {
    const c = category(r.category)
    add(r.era, {
      sort: r.when.sortKey,
      rank: rank(r.category),
      node: <ResearchRow key={r.id} r={r} kind={c.name} mark={c.mark} />,
    })
  }
  const memoryKind = category('memories').name
  for (const r of memories.rows)
    add(memoryEra(r), {
      sort: r.sortKey,
      rank: rank('memories'),
      node: <MemoryItem key={r.id} r={r} kind={memoryKind} />,
    })
  // By code point, not by locale: the keys are ISO dates (and U+FFFF), compared as written.
  const byKey = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)
  for (const items of byEra.values()) items.sort((a, b) => byKey(a.sort, b.sort) || a.rank - b.rank)
  return byEra
}

export function Timeline({ memories }: { memories: Memories }) {
  const { intro } = timelineData
  const byEra = itemsByEra(memories)
  const eraLabels: EraLabel[] = timelineEras.map((e) => ({
    key: e.key,
    title: e.title,
    span: e.span,
    firstYear: e.firstYear,
    events: milestones
      .filter((m) => m.era === e.key)
      .map((m) => ({ slug: m.slug, year: m.when.start.slice(0, 4), short: m.short })),
  }))
  const photos: ViewerPhoto[] = [
    ...milestones.flatMap((m) =>
      photosOf(m).map((photo, i) => ({
        key: photoKey(m.slug, i),
        src: photo.src,
        full: fullResolution(photo.src),
        alt: photo.alt,
        label: m.title,
        caption: <ViewerCaption photo={photo} />,
      })),
    ),
    ...rows.flatMap((r) =>
      r.thumb
        ? [
            {
              key: r.id,
              src: fullResolution(r.thumb.src) ?? r.thumb.src,
              full: null,
              alt: r.thumb.alt,
              label: r.title,
              caption: (
                <div className="pvCaption">
                  <p className="pvDate">{r.when.text}</p>
                  <p className="pvText">{r.title}</p>
                  <p className="pvCredit">{r.thumb.credit}</p>
                </div>
              ),
            },
          ]
        : [],
    ),
  ]
  return (
    <div className="timeline" data-timeline>
      {/* Past the legend and the list of parts, to the first part's heading. Shown on keyboard focus. */}
      <a href={'#era-' + timelineEras[0].key} data-skip-era className="tmSkip">
        Skip to the first part
      </a>
      <header className="tmHead">
        <h1>{intro.h1}</h1>
        <p className="tmLede">{intro.lede}</p>
      </header>
      <PhoneBar eras={eraLabels} />
      <div className="tmBody">
        <LegendDock>
          <Legend memories={memories} />
        </LegendDock>
        <script dangerouslySetInnerHTML={{ __html: applyShow + ';' + standIn }} />
        <EraRail eras={eraLabels} />
        <div className="tmEras">
          {timelineEras.map((era, n) => (
            <section
              key={era.key}
              id={'era-' + era.key}
              data-era={era.key}
              aria-labelledby={'era-' + era.key + '-title'}
              className="tmEra"
            >
              <header className="tmEraHead">
                <p className="tmEraPart">
                  Part {n + 1} of {timelineEras.length}
                </p>
                <h2 id={'era-' + era.key + '-title'} tabIndex={-1}>
                  {era.title}
                </h2>
                <p className="tmEraSpan">
                  {era.span} · {eraLabels[n].events.length} events
                </p>
                <p className="tmEraIntro">{era.intro}</p>
              </header>
              <ol className="tmList">{byEra.get(era.key)?.map((item) => item.node)}</ol>
            </section>
          ))}
          <section data-closing className="tmClosing" aria-labelledby="tm-closing-title">
            <h2 id="tm-closing-title">See more</h2>
            <ul>
              <li>
                <Link href="/explore" prefetch={false}>
                  See today&apos;s island on the map
                  <ArrowRight size={20} aria-hidden />
                </Link>
              </li>
              <li>
                <Link href="/stories" prefetch={false}>
                  Read the stories
                  <ArrowRight size={20} aria-hidden />
                </Link>
              </li>
              {/* Only while story sharing is open, as on the home page: otherwise the page it
                  leads to would only say that sharing is switched off. */}
              {memories.available && (
                <li>
                  <Link href="/stories/write" prefetch={false}>
                    Have a photograph or a memory we are missing?
                    <ArrowRight size={20} aria-hidden />
                  </Link>
                </li>
              )}
            </ul>
          </section>
        </div>
      </div>
      <TimelineViewer photos={photos} />
      <noscript>
        <style>{noScript}</style>
      </noscript>
    </div>
  )
}
