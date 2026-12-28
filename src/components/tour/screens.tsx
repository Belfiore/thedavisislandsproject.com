'use client'
// The tour's four kinds of screen. Each is plain text and pictures that read in order without any
// script; tour.tsx shows them one at a time.
import { useMemo, type MouseEvent, type ReactNode } from 'react'
import { ArrowRight, Car, Check, ChevronDown, CornerDownRight, ExternalLink, Footprints } from 'lucide-react'
import Link from 'next/link'
import { closing, cover, learn } from '@/content/tour/cover'
import {
  directionsTo,
  distance,
  legMinutes,
  legTo,
  minutes,
  pace,
  pairOf,
  recordings,
  shotsOf,
  stopOf,
  tourMap,
  walkingMinutes,
  wholeTime,
  type Mode,
  type Route,
  type RouteLeg,
  type StopSlug,
} from '@/content/tour'
import { places } from '@/content/tour/places'
import { before, carts, detours, sit, type Tip } from '@/content/tour/visit'
import { metres } from '@/content/tour/ground'
import { start } from '@/content/tour/walks'
import { TourMapFrame } from './map'
import { aside, pairs } from './plan'
import { creditOf, Figure, Photo, Strip, useViewer } from './photos'
import { legScene, nameOf, placeOf, routeScene, stopScene } from './scenes'
import { Listen, type Clip, type Voice } from './voice'
import { WhereAmI, type Where } from './where'
import { closeups, pictures } from '@/content/tour'

/** What every screen is given. `alone` once the page shows one screen at a time. */
export type Shared = { route: Route; voice: Voice; where: Where; seen: readonly StopSlug[]; alone: boolean; go: (address: string) => void }

export const stopClip = (slug: StopSlug): Clip => ({ id: slug, title: stopOf(slug).title, words: stopOf(slug).audio, file: recordings[slug] })
/** Fourteen walks share their two stops with a drive, and in all but one the words differ, so a recording for the cart loop has its own name. */
export const legClip = (leg: RouteLeg, mode: Mode): Clip => {
  const id = (mode === 'cart' ? 'cart-' : '') + leg.from + '-to-' + leg.to
  return { id, title: 'Directions', words: [leg.audio], file: recordings[id] }
}
/** A click that asks for a new tab or window, which the browser does by itself. */
const elsewhere = (e: MouseEvent) => e.metaKey || e.ctrlKey || e.shiftKey
const capital = (s: string) => s[0].toUpperCase() + s.slice(1)

/** The screen's own heading takes the focus when the screen changes (tour.tsx). */
function Title({ alone, children, className }: { alone: boolean; children: ReactNode; className?: string }) {
  const H = alone ? 'h1' : 'h2'
  return (
    <H className={'tourTitle ' + (className ?? '')} tabIndex={-1} data-title>
      {children}
    </H>
  )
}

export function Stop({ slug, route, voice, where, alone, go }: Shared & { slug: StopSlug }) {
  const stop = stopOf(slug),
    n = route.stops.indexOf(slug) + 1,
    spot = tourMap.spots[slug],
    shots = shotsOf(slug),
    pair = pairOf(slug),
    { viewer, open } = useViewer(stop.title, shots)
  const scene = useMemo(() => stopScene(slug), [slug])
  const by = (asset: string) => shots.find((s) => s.asset === asset)!
  // A photograph shown as part of the pair, or to be held up, is not shown again in the strip.
  const apart = new Set([pair?.then, pair?.now, stop.hold?.shot].filter(Boolean)),
    strip = shots.filter((s) => !apart.has(s.asset))
  const optional = slug === 'tampa-general' && route.mode === 'walk'
  return (
    <article className="tourStop" data-stop={slug}>
      <header className="stopHead">
        {/* One screen at a time, the bar above it has the number. */}
        {!alone && <p className="stopNo">{n ? `Stop ${n}` : 'On the cart loop'}</p>}
        <Title alone={alone}>{stop.title}</Title>
        <p className="stopWhy">{stop.why}</p>
        {optional && <p className="standNote">This stop is optional. The bridges are just past it.</p>}
        {voice.id === slug && <Listen voice={voice} clip={stopClip(slug)} what="Listen to this stop" />}
      </header>

      <section className="standHere">
        <h2>Stand here</h2>
        <p>
          {stop.stand.say} <strong>Face {stop.stand.facing}</strong>
        </p>
        {stop.stand.note && <p className="standNote">{stop.stand.note}</p>}
      </section>
      {alone && (
        <div className="mapSide">
          <TourMapFrame scene={scene} label={`where to stand for ${stop.title}`} where={where} />
          <WhereAmI where={where} to={places[slug].stand} name="the spot" />
        </div>
      )}

      <section className="lookFor">
        <h2>Look for these</h2>
        <ol>
          {stop.cues.map((cue, i) => (
            <li key={cue.title}>
              {cue.shot && (
                <button type="button" className="cuePhoto" onClick={() => open(cue.shot!)} aria-label={`${pictures[cue.shot].year ?? pictures[cue.shot].date}. Enlarge the photograph: ${by(cue.shot).alt}`}>
                  <Photo shot={by(cue.shot)} part={closeups[slug]?.[i]} sizes="140px" />
                  <small>{pictures[cue.shot].year ?? pictures[cue.shot].date}</small>
                </button>
              )}
              <h3>{cue.title}</h3>
              {cue.toward && <p className="cueWhere">{spot.cues[i]}</p>}
              <p>{cue.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="thenNow">
        <h2>{pair ? 'Then and now' : stop.hold ? 'Hold up this picture' : 'Photographs'}</h2>
        {pair && (
          <>
            <p>{pair.say}</p>
            <div className="tourPair">
              {[pair.then, pair.now].map((id) => (
                <Figure key={id} shot={by(id)} onOpen={open} sizes="(max-width: 740px) 92vw, 330px" label={String(pictures[id].year ?? pictures[id].date)} />
              ))}
            </div>
          </>
        )}
        {stop.hold && (
          <>
            <p>{stop.hold.say}</p>
            <Figure shot={by(stop.hold.shot)} onOpen={open} sizes="(max-width: 740px) 92vw, 620px" className="tourHold" />
          </>
        )}
        {strip.length > 0 && <Strip shots={strip} onOpen={open} label={`Photographs of ${stop.title}`} />}
        {stop.fewer && <p className="fewer">{stop.fewer}</p>}
        {viewer}
      </section>

      <section className="theStory">
        <h2>The story</h2>
        {stop.story.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </section>

      <section className="beforeLeave">
        <h2>Before you leave</h2>
        <p>{stop.leave}</p>
      </section>

      <details className="moreHistory">
        <summary>
          More history <ChevronDown size={20} aria-hidden="true" />
        </summary>
        <p className="moreAddress">{stop.more.address}</p>
        {stop.more.history.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <h3>Sources</h3>
        <ul>
          {stop.more.sources.map((s) => (
            <li key={s.title}>
              {s.href ? (
                <a href={s.href} target="_blank" rel="noreferrer">
                  {s.title}
                </a>
              ) : (
                s.title
              )}
            </li>
          ))}
        </ul>
        {!voice.able && (
          <>
            <h3>The spoken guide, in writing</h3>
            {stop.audio.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </>
        )}
      </details>
      {slug === 'marjorie-park' && route.mode === 'walk' && alone && <HospitalChoice route={route} go={go} />}
    </article>
  )
}

/** The one choice on the walk: the hospital, or straight on to the bridges. */
function HospitalChoice({ route, go }: { route: Route; go: Shared['go'] }) {
  const skipped = !route.stops.includes('tampa-general')
  return (
    <p className="hospitalChoice">
      {skipped ? 'You have left out Tampa General Hospital.' : `The hospital comes next. It is optional, and leaving it out saves ${distance(tourMap.shortcut.saves)}, because the bridges are just past it.`}{' '}
      <button type="button" onClick={() => go(skipped ? 'keep' : 'skip')}>
        {skipped ? 'Put it back' : 'Go straight to the bridges'}
      </button>
    </p>
  )
}

export function Walk({ leg, route, voice, where, alone }: Shared & { leg: RouteLeg }) {
  const scene = useMemo(() => legScene(leg), [leg])
  const to = capital(nameOf(leg.to)),
    back = leg.to === 'start',
    rides = leg.run.steps.some((s) => !s.foot),
    // The place to leave the cart: the end of the last stretch that is driven, which may be short of the spot.
    parked = [...leg.steps].filter((_, i) => !leg.run.steps[i].foot).at(-1)?.to,
    // What there is to see on the way belongs with the step that passes it.
    pass = leg.along ? passing(leg) : -1,
    time = legMinutes(leg),
    n = back ? 0 : route.stops.indexOf(leg.to as StopSlug) + 1
  return (
    <article className="tourWalk" data-leg={leg.from + '-to-' + leg.to}>
      <header className="stopHead">
        {!alone && <p className="stopNo">{back ? 'The way back' : `To stop ${n}`}</p>}
        <Title alone={alone}>
          {rides ? 'Go' : 'Walk'} to {nameOf(leg.to)}
        </Title>
        <p className="legSum">
          {rides ? <Car size={20} aria-hidden="true" /> : <Footprints size={20} aria-hidden="true" />} <b>{minutes(time)}</b> {distance(leg.run.metres)}
        </p>
      </header>
      <dl className="fromTo">
        <div>
          <dt>
            <i className="here">A</i> You are here
          </dt>
          <dd>{leg.from === 'start' ? 'The public parking lot at Marjorie Park, on Columbia Drive' : stopOf(leg.from).title}</dd>
        </div>
        <div>
          <dt>
            <i className="go">B</i> Go here
          </dt>
          <dd>{back ? 'The parking lot where you started' : stopOf(leg.to as StopSlug).title}</dd>
        </div>
      </dl>
      {alone && (
        <div className="mapSide">
          <TourMapFrame scene={scene} label={`the way to ${to}`} where={where} className="legMap" first={{ w: 390, h: 366 }} />
          <WhereAmI where={where} to={placeOf(leg.to)} name={back ? 'the lot' : 'the next spot'} />
        </div>
      )}
      <section className="steps">
        <h2>Which way</h2>
        <ol>
          {leg.steps.map((s, i) => (
            <li key={i}>
              <p>{s.say}</p>
              <small>
                {route.mode === 'cart' && (leg.run.steps[i].foot ? 'On foot, ' : 'Drive, ')}
                {distance(leg.run.steps[i].metres)}
              </small>
              {i === pass && leg.along && (
                <div className="along">
                  <h3>
                    <span>On the way</span> {leg.along.title}
                  </h3>
                  <p>{leg.along.text}</p>
                </div>
              )}
            </li>
          ))}
        </ol>
        <p className="arrive">
          <Check size={20} aria-hidden="true" /> {leg.arrive}
        </p>
        <Listen voice={voice} clip={legClip(leg, route.mode)} what="Hear the directions" />
      </section>
      <p className="googleWay">
        <a href={directionsTo(parked ?? placeOf(leg.to), rides ? 'cart' : 'walk')} target="_blank" rel="noreferrer">
          {rides ? 'Open driving directions' : 'Open walking directions'} <ExternalLink size={16} aria-hidden="true" />
        </a>
        <span>In Google Maps, {parked ? 'to where you park' : 'to the exact spot'}.</span>
      </p>
    </article>
  )
}

/** The step of a walk that passes the thing to see on the way. */
export function passing(leg: RouteLeg) {
  const at = metres(leg.along!.at)
  const off = leg.run.steps.map((s) => {
    const line = pairs(s.line)
    return Math.min(...line.slice(1).map((b, i) => aside(at, line[i], b)))
  })
  return off.indexOf(Math.min(...off))
}

function Tips({ tips, cart }: { tips: readonly Tip[]; cart: boolean }) {
  return (
    <dl className="tips">
      {(cart ? tips.filter((t) => t.cart !== null).map((t) => ({ ...t, ...t.cart })) : tips).map((t) => (
        <div key={t.title}>
          <dt>{t.title}</dt>
          <dd>
            {t.text}
            {t.source && (
              <>
                {' '}
                <a href={t.source.href} target="_blank" rel="noreferrer">
                  {t.source.title}
                </a>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The stops in order: on the overview and in the sheet that the progress bar opens. */
export function StopList({ route, seen, here, go, distances = true }: { route: Route; seen: readonly StopSlug[]; here?: StopSlug; go: Shared['go']; distances?: boolean }) {
  return (
    <ol className="stopList">
      {route.stops.map((slug, i) => {
        const stop = stopOf(slug),
          leg = legTo(route, slug)!
        return (
          <li key={slug}>
            <a
              href={'#' + slug}
              aria-current={slug === here ? 'step' : undefined}
              onClick={(e) => {
                if (elsewhere(e)) return
                e.preventDefault()
                go('#' + slug)
              }}
            >
              {/* The name follows, and the stop's own screen describes the picture. */}
              <Photo shot={shotsOf(slug)[0]} sizes="90px" plain />
              <span className="listNo">{i + 1}</span>
              <span className="listWords">
                <b>{stop.title}</b>
                <span>{stop.fate}</span>
                {distances && (
                  <small>
                    {i ? `${distance(leg.run.metres)} from stop ${i}` : `${distance(leg.run.metres)} from the parking lot`}
                    {slug === 'tampa-general' && route.mode === 'walk' ? ', optional' : ''}
                  </small>
                )}
              </span>
              {seen.includes(slug) && (
                <span className="listSeen">
                  <Check size={18} aria-hidden="true" /> <span className="visuallyHidden">Visited</span>
                </span>
              )}
            </a>
          </li>
        )
      })}
    </ol>
  )
}

export function Overview({ route, seen, alone, go, setMode, resume, early, again, begin }: Shared & { early: boolean; setMode: (mode: Mode) => void; resume: { address: string; label: string; under: string } | null; again: () => void; begin: () => void }) {
  const cart = route.mode === 'cart',
    c = pictures[cover.shot.asset]
  const scene = useMemo(() => routeScene(route, seen), [route, seen])
  const last = route.legs.length ? route.legs[0] : null
  return (
    <article className="tourCover">
      <header className="coverTop">
        <div className="coverPhoto">
          <Photo shot={cover.shot} sizes="(max-width: 740px) 100vw, 56vw" eager />
        </div>
        <div className="coverWords">
          <p className="coverEyebrow">{cart ? 'A tour by cart or car' : 'A walking tour'} · Davis Islands, Tampa</p>
          <h1 className="tourTitle" tabIndex={-1} data-title>
            {cover.title}
          </h1>
          <p className="coverHook">{cover.hook}</p>
          <dl className="coverFacts">
            <div>
              <dt>{distance(route.metres)}</dt>
              <dd>{cart ? 'by cart or car' : 'on foot'}</dd>
            </div>
            <div>
              <dt>{wholeTime(route)}</dt>
              <dd>with time to look</dd>
            </div>
            <div>
              <dt>{route.stops.length} stops</dt>
              <dd>start at any one</dd>
            </div>
          </dl>
          <p className="coverEnds">
            Starts and ends at the parking lot in Marjorie Park.{' '}
            {!cart && (
              <a
                href="#how"
                onClick={(e) => {
                  e.preventDefault()
                  const how = document.getElementById('how')
                  how?.scrollIntoView({ block: 'center' })
                  how?.querySelector<HTMLElement>('[aria-pressed=false]')?.focus({ preventScroll: true })
                }}
              >
                Coming by golf cart or car?
              </a>
            )}
          </p>
          <div className="coverGo">
            <a
              className="tourMain"
              href={resume ? resume.address : '#walk-' + (last?.to ?? '')}
              onClick={(e) => {
                if (elsewhere(e)) return
                e.preventDefault()
                if (early) return
                if (resume) go(resume.address)
                else begin()
              }}
            >
              <span>
                {resume ? resume.label : cart ? 'Start the loop' : 'Start the walk'}
                {resume && <small>{resume.under}</small>}
              </span>
              <ArrowRight size={22} aria-hidden="true" />
            </a>
            {(resume || seen.length > 0) && (
              <button type="button" className="quiet" onClick={() => early || again()}>
                Start over
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="coverBody">
        <section className="coverMap">
          <h2>The route</h2>
          <p>
            {cart
              ? 'All the way round the island, down to the airport and the yacht club. Some stretches at the north end are on foot.'
              : `A loop through the north half of the island: ${walkingMinutes(route)} minutes of walking, on sidewalks and through the park, with a crosswalk wherever you cross the boulevard. Most of the side streets have no painted crosswalk, so look both ways there.`}
          </p>
          <TourMapFrame scene={scene} label="the whole route" className="routeMap" first={{ w: 358, h: 460 }} />
          <p className="getThere">
            <a href={directionsTo(start, 'cart')} target="_blank" rel="noreferrer">
              Directions to the parking lot <ExternalLink size={16} aria-hidden="true" />
            </a>
          </p>
        </section>

        <section className="coverLearn">
          <h2>What you will learn</h2>
          <ol>
            {learn.map((l) => (
              <li key={l.title}>
                <h3>{l.title}</h3>
                <p>{l.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="coverStops">
          <h2>The stops</h2>
          <StopList route={route} seen={seen} go={go} />
        </section>

        <section className="coverBefore">
          <h2>Before you go</h2>
          <Tips tips={before} cart={cart} />
        </section>

        <section className="coverMode" id="how">
          <h2>{cart ? 'By cart or car' : 'On foot'}</h2>
          <p>
            {cart
              ? 'The loop has all eighteen stops, with the country club, the airport, the seaplane basin and the yacht club added.'
              : 'Four more stops, down by the airport and the yacht club, are too far to walk. They are on the loop for a golf cart or a car.'}
          </p>
          {alone && (
            <div className="modes" role="group" aria-label="How you are going">
              <button type="button" aria-pressed={!cart} onClick={() => setMode('walk')}>
                Walk
              </button>
              <button type="button" aria-pressed={cart} onClick={() => setMode('cart')}>
                Cart or car
              </button>
            </div>
          )}
          {cart && <Tips tips={carts} cart />}
        </section>

        <p className="coverCredit">
          The photograph at the top: {cover.shot.caption} {creditOf(c)}
          {c.source && (
            <>
              {'. '}
              <a href={c.source} target="_blank" rel="noreferrer">
                See it at the library
              </a>
            </>
          )}
        </p>
      </div>
    </article>
  )
}

/** "0.8 miles from the lot, 17 min on foot": measured, like the walks. */
const farOf = (name: string) => `${distance(tourMap.beyond[name])} from the lot, ${minutes(Math.round(tourMap.beyond[name] / pace.walk))} on foot`

export function Finish({ route, seen, alone, go }: Shared) {
  const visited = route.stops.filter((s) => seen.includes(s)).length
  const cart = route.mode === 'cart'
  return (
    <article className="tourFinish">
      <header className="stopHead">
        <p className="stopNo">The end</p>
        <Title alone={alone}>You are back where you started</Title>
        <p className="stopWhy">{closing}</p>
      </header>
      <dl className="coverFacts">
        <div>
          <dt>
            {visited || route.stops.length} {visited === 1 ? 'stop' : 'stops'}
          </dt>
          <dd>{!visited ? 'on the route' : visited < route.stops.length ? `of the ${route.stops.length}` : 'all of them'}</dd>
        </div>
        <div>
          <dt>{distance(route.metres)}</dt>
          <dd>{cart ? 'if you drove it all' : 'if you walked it all'}</dd>
        </div>
      </dl>
      <section className="sawThese">
        <h2>What you saw</h2>
        <StopList route={route} seen={seen} go={go} distances={false} />
      </section>
      <section>
        <h2>{cart ? 'Where you parked' : 'Your car'}</h2>
        <p>
          {cart ? 'The loop' : 'The walk'} ends at the lot in Marjorie Park where it began. If you stopped somewhere else,{' '}
          <a href={directionsTo(start, route.mode)} target="_blank" rel="noreferrer">
            get {cart ? 'driving' : 'walking'} directions back to it
          </a>
          .
        </p>
      </section>
      <section>
        <h2>Sit down</h2>
        <p>
          {sit.text} The corner by Bay Isle is {farOf('village')}.
        </p>
        {sit.places && sit.places.length > 0 && (
          <ul className="sitList">
            {sit.places.map((p) => (
              <li key={p.name}>
                <b>{p.name}</b> {p.text}
              </li>
            ))}
          </ul>
        )}
        <p>
          <Link href="/village" prefetch={false}>
            Who was in those shops before, year by year
          </Link>
        </p>
      </section>
      {detours.length > 0 && (
        <section>
          <h2>More to see nearby</h2>
          <ul className="detours">
            {detours.map((d) => (
              <li key={d.slug}>
                {d.shot && <Photo shot={d.shot} sizes="(max-width: 740px) 92vw, 420px" />}
                <h3>{d.title}</h3>
                <p className="moreAddress">
                  {d.address}, {farOf(d.slug)}
                </p>
                <p>{d.text}</p>
                {d.note && <p className="standNote">{d.note}</p>}
                {d.shot && (
                  <p className="photoCredit">
                    The photograph: {pictures[d.shot.asset].date}, {creditOf(pictures[d.shot.asset])}
                  </p>
                )}
                <a href={directionsTo(d.at, route.mode)} target="_blank" rel="noreferrer">
                  {cart ? 'Driving' : 'Walking'} directions <ExternalLink size={15} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>Keep going at home</h2>
        <ul className="onward">
          {[
            ['/explore', 'The island in 3D', 'See the same streets as they were in any year.'],
            ['/stories', 'The stories', 'The sale, the crash and the people, told at length.'],
            ['/timeline', 'The timeline', 'Everything in order, with its sources.'],
          ].map(([href, name, text]) => (
            <li key={href}>
              <Link href={href} prefetch={false}>
                <CornerDownRight size={18} aria-hidden="true" />
                <span>
                  <b>{name}</b> {text}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}
