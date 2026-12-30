import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { fitted, Plan } from '../src/components/tour/plan'
import { legScene, namedIn } from '../src/components/tour/scenes'
import { legClip } from '../src/components/tour/screens'
import { pickEnglishVoice, splitSentences } from '../src/components/tour/speech'
import { AT_A_STOP, directionsTo, distance, legMinutes, pairOf, pictures, routeOf, shotsOf, slugs, start, stopOf, stops, tourMap, walkingMinutes, wasStop, wholeTime, type Flat, type RouteLeg, type StopSlug } from '../src/content/tour'
import { closing, cover, learn } from '../src/content/tour/cover'
import { bearing, metres, turnFrom, winds, windOf } from '../src/content/tour/ground'
import { places } from '../src/content/tour/places'
import { addressOf, modeFor, screenAt } from '../src/content/tour/screens'
import { before, carts, detours, sit } from '../src/content/tour/visit'

type XY = [number, number]
const walk = routeOf('walk'),
  short = routeOf('walk', true),
  cart = routeOf('cart')
const words = (text: string | readonly string[]) => [text].flat().join(' ').split(/\s+/).filter(Boolean).length
const pairs = (line: Flat): XY[] => Array.from({ length: line.length / 2 }, (_, i) => [line[2 * i], line[2 * i + 1]])
const inside = ([x, y]: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i],
      [bx, by] = ring[j]
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) hit = !hit
  }
  return hit
}
/** The nearest place on a line, and how far it is. */
function nearest([x, y]: XY, line: XY[]) {
  let best = { off: Infinity, at: line[0] }
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1],
      [bx, by] = line[i],
      dx = bx - ax,
      dy = by - ay,
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))),
      at: XY = [ax + dx * t, ay + dy * t],
      off = Math.hypot(at[0] - x, at[1] - y)
    if (off < best.off) best = { off, at }
  }
  return best
}
/** Places every few metres along a line. */
function sampled(line: XY[], every = 5) {
  const out: XY[] = [line[0]]
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]],
      n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / every))
    for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])
  }
  return out
}
const compass = (a: XY, b: XY) => ((Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI + 360) % 360
// The seawall sidewalk by the bridges runs along the very edge of the island's outline, which is drawn to a few metres.
const ashore = (p: XY) => land.some((ring) => inside(p, ring) || nearest(p, [...ring, ring[0]]).off <= 5)
const roads = tourMap.roads.filter((r) => r.name).map((r) => ({ name: r.name, line: pairs(r.line) })),
  buildings = [...tourMap.buildings, ...slugs.flatMap((s) => (places[s].buildings ? tourMap.spots[s].subject : []))].map(pairs),
  paths = tourMap.paths.map(pairs),
  land = tourMap.land.map(pairs)
const everyLeg: { mode: string; leg: RouteLeg }[] = [...walk.legs.map((leg) => ({ mode: 'walk', leg })), ...short.legs.filter((l) => l.from === 'marjorie-park').map((leg) => ({ mode: 'short', leg })), ...cart.legs.map((leg) => ({ mode: 'cart', leg }))]
const nameOf = ({ mode, leg }: (typeof everyLeg)[number]) => `${mode}, ${leg.from} to ${leg.to}`

test('eighteen stops: fourteen on the walk, all of them on the cart loop', () => {
  assert.deepEqual(stops.map((s) => s.slug), [...slugs])
  assert.equal(walk.stops.length, 14)
  assert.equal(short.stops.length, 13)
  assert.equal(cart.stops.length, 18)
  assert.deepEqual([...cart.stops].sort(), [...slugs].sort())
  const only = slugs.filter((s) => !walk.stops.includes(s))
  assert.deepEqual([...only].sort(), ['airport', 'country-club', 'seaplane-basin', 'yacht-club'])
  for (const s of stops) assert.equal(s.route, only.includes(s.slug) ? 'cart' : 'both', s.slug)
  assert.deepEqual(walk.stops.filter((s) => !short.stops.includes(s)), ['tampa-general'])
})

test('every stop says why, where to stand, which way to face and what to look for', () => {
  const whys = new Set<string>()
  for (const s of stops) {
    assert.ok(s.title && s.short && s.fate, s.slug)
    assert.ok(words(s.why) < 20 && words(s.why) > 5, `${s.slug} why: ${words(s.why)} words`)
    whys.add(s.why)
    assert.ok(words(s.stand.say) >= 6, s.slug + ' stand')
    assert.ok(words(s.stand.facing) >= 2, s.slug + ' facing')
    assert.equal(s.cues.length, 3, s.slug)
    for (const c of s.cues) assert.ok(words(c.title) <= 9 && words(c.text) >= 8, `${s.slug}: ${c.title}`)
    assert.ok(words(s.story) >= 80 && words(s.story) <= 130, `${s.slug} story: ${words(s.story)} words`)
    assert.ok(words(s.leave) >= 8, s.slug + ' leave')
    // 60 to 90 seconds at the pace of a browser's voice.
    assert.ok(words(s.audio) >= 135 && words(s.audio) <= 225, `${s.slug} audio: ${words(s.audio)} words`)
    assert.ok(s.more.address.length > 10 && words(s.more.history) >= 80 && s.more.sources.length, s.slug + ' more')
  }
  assert.equal(whys.size, stops.length, 'no two stops give the same reason')
})

test('where people live, the page says so and keeps the reader on the public side', () => {
  for (const slug of ['villa-de-leon', 'aegean-avenue', 'palace-of-florence', 'mirasol', 'west-davis', 'coliseum', 'country-club', 'palmerin'] as const) {
    const note = stopOf(slug).stand.note ?? ''
    assert.match(note, /private|people live here|assisted living/i, slug)
    assert.match(note, /from the sidewalk|on the sidewalk|from across the street|from this corner|on your side of the boulevard/i, slug)
  }
  // The school and the two clubs, where nobody lives.
  for (const [slug, says] of [
    ['administration-building', /working school.*Stay on this side/],
    ['merry-makers', /private club.*from the sidewalk/],
    ['yacht-club', /private.*Look from here/],
  ] as const)
    assert.match(stopOf(slug).stand.note ?? '', says, slug)
})

test('photographs carry a year, a credit and a source, and are described', () => {
  const shown = new Set<string>()
  for (const s of stops) {
    const shots = shotsOf(s.slug)
    assert.ok(shots.length >= 3 || s.fewer, s.slug + ' has fewer than three photographs and does not say why')
    assert.equal(new Set(shots.map((x) => x.asset)).size, shots.length, s.slug + ' repeats a photograph')
    for (const shot of shots) {
      const p = pictures[shot.asset]
      assert.ok(p, shot.asset)
      assert.ok(p.src && p.width > 0 && p.height > 0 && p.date && (p.creator || p.credit), shot.asset)
      if (shot.asset.startsWith('ast-')) {
        assert.match(p.source, /^https:\/\//, shot.asset)
        assert.match(p.src, /^https:\/\/|^\/stories\//, shot.asset)
        assert.match(p.rights, /^(Public domain|No known copyright restrictions|CC0|CC BY(-SA)? \d\.\d)$/, shot.asset)
        assert.match(p.date, /^(?:(?:About|Before) )?(?:[A-Z][a-z]+ (?:\d{1,2}, )?)?\d{4}s?$|^Undated$/, shot.asset + ' prints its date as ' + p.date)
        // The link is to the license that is named, and what is free of copyright has none.
        assert.equal(p.rightsHref.replace(/\/$/, ''), /^CC BY/.test(p.rights) ? 'https://creativecommons.org/licenses/' + p.rights.slice(3).toLowerCase().replace(' ', '/') : '', shot.asset)
        // A Creative Commons license asks for the photographer's name.
        if (/^CC BY/.test(p.rights)) assert.ok(p.creator && !/contributor/i.test(p.creator), shot.asset + ' names nobody')
        assert.doesNotMatch(p.credit, /HCPLC|p15391coll1|NoC-US|\(CC/, shot.asset)
      }
      assert.ok(words(shot.caption) >= 4 && words(shot.alt) >= 5, `${s.slug} ${shot.asset}`)
      shown.add(shot.asset)
    }
    const pair = pairOf(s.slug)
    for (const id of [pair?.then, pair?.now, s.hold?.shot, ...s.cues.map((c) => c.shot)]) if (id) assert.ok(shots.some((x) => x.asset === id), `${s.slug}: ${id} is not one of its photographs`)
    if (pair) assert.ok((pictures[pair.then].year ?? 0) < (pictures[pair.now].year ?? 0), s.slug + ': then comes before now')
  }
  assert.ok(shown.size >= 60, `${shown.size} photographs`)
  assert.ok(pictures[cover.shot.asset])
})

test('words about a photograph that name a recent year name the one it was taken', () => {
  for (const { slug } of stops) {
    const pair = pairOf(slug)
    for (const [asset, text] of [...shotsOf(slug).map((x) => [x.asset, x.caption]), ...(pair ? [[pair.now, pair.say]] : [])]) {
      const years = text.match(/\b20\d\d\b/g)
      assert.ok(!years || years.includes(String(pictures[asset].year)), `${slug} ${asset}, of ${pictures[asset].year}: ${text}`)
    }
  }
  // The register has 2007 for the court of the Villa. Its page, and research under ast-9905, have the day.
  assert.deepEqual([pictures['ast-9517'].date, pictures['ast-9517'].year], ['October 29, 2006', 2006])
})
test('no picture asks Wikimedia for its untouched original', () => {
  // Wikimedia cuts only its own sizes and rounds up. When the next one is no smaller than the picture it sends the original, from a server that turns requests away.
  const cut = [500, 960, 1280]
  let asked = 0
  for (const p of Object.values(pictures))
    for (const [, w] of `${p.src} ${p.srcSet ?? ''} ${p.thumb}`.matchAll(/Special:FilePath\S+width=(\d+)/g)) {
      asked++
      const sent = cut.find((c) => c >= Number(w)) ?? Infinity
      assert.ok(sent < p.width, `${p.id} asks for ${w} and would be sent ${sent}, but is only ${p.width} wide`)
    }
  assert.ok(asked > 20)
})

test('every standing spot is on dry land, off the road, clear of every building and beside a walk', () => {
  for (const slug of slugs) {
    const at = metres(places[slug].stand)
    assert.ok(ashore(at), slug + ' is on land')
    assert.ok(!buildings.some((ring) => inside(at, ring)), slug + ' is inside a building')
    const road = Math.min(...roads.map((r) => nearest(at, r.line).off))
    assert.ok(road >= 4.5, `${slug} is ${road.toFixed(1)} m from the middle of a street`)
    const path = Math.min(...paths.map((p) => nearest(at, p).off))
    // The lawn at Marjorie Park has no path; places.ts says what the spot is on.
    if (!places[slug].on) assert.ok(path <= 8, `${slug} is ${path.toFixed(1)} m from the nearest sidewalk or path`)
  }
})

test('no standing spot is on a private lot', () => {
  const lots = JSON.parse(readFileSync('research/datasets/timeline/geometry/parcels-2026-wgs84.geojson', 'utf8')).features as { properties: { parcel_id: string; site_address: string }; geometry: { type: string; coordinates: XY[][] | XY[][][] } }[]
  // A lot that is not a street, where the public may walk: the City's park, the hospital's garden and the walk in front of the airport terminal.
  const open: Partial<Record<StopSlug, string>> = { 'marjorie-park': '1962850000', 'tampa-general': '1962850050', airport: '1693200000' }
  for (const slug of slugs) {
    const on = lots.filter((lot) => (lot.geometry.type === 'Polygon' ? [lot.geometry.coordinates as XY[][]] : (lot.geometry.coordinates as XY[][][])).some(([ring]) => inside(places[slug].stand as unknown as XY, ring)))
    assert.deepEqual(on.map((lot) => lot.properties.parcel_id), open[slug] ? [open[slug]] : [], `${slug} is on the lot of ${on.map((lot) => lot.properties.site_address)}`)
  }
})

test('each walk and drive runs from one standing spot to the next, and the distances add up', () => {
  for (const route of [walk, short, cart]) {
    let at: XY = metres(start)
    let total = 0
    assert.equal(route.legs[0].from, 'start')
    assert.equal(route.legs.at(-1)!.to, 'start')
    route.legs.forEach((leg, i) => {
      if (i) assert.equal(leg.from, route.legs[i - 1].to)
      assert.equal(leg.run.from, leg.from)
      assert.equal(leg.run.to, leg.to)
      assert.equal(leg.run.steps.length, leg.steps.length, `${leg.from} to ${leg.to}`)
      let measured = 0
      for (const step of leg.run.steps) {
        const line = pairs(step.line)
        assert.ok(Math.hypot(line[0][0] - at[0], line[0][1] - at[1]) < 25, `${leg.from} to ${leg.to} starts where the last step ended`)
        at = line.at(-1)!
        assert.ok(step.metres > 0)
        measured += step.metres
        const long = line.slice(1).reduce((n, p, k) => n + Math.hypot(p[0] - line[k][0], p[1] - line[k][1]), 0)
        assert.ok(Math.abs(long - step.metres) < 4 + step.metres * 0.03, `${leg.from} to ${leg.to}: ${step.metres} m told, ${long.toFixed(0)} m drawn`)
      }
      const goal = metres(leg.to === 'start' ? start : places[leg.to].stand)
      assert.ok(Math.hypot(goal[0] - at[0], goal[1] - at[1]) < 25, `${leg.from} to ${leg.to} ends at the spot`)
      assert.equal(leg.run.metres, measured)
      assert.ok(legMinutes(leg) >= 1)
      assert.ok(words(leg.arrive) >= 5 && words(leg.audio) >= 8)
      total += measured
    })
    assert.equal(route.metres, total)
  }
  assert.ok(walk.metres > 4000 && walk.metres < 5600, `${walk.metres} m on foot`)
  assert.equal(tourMap.shortcut.saves, walk.metres - short.metres)
  // The time on the cover: the walking at 80 metres a minute, and time at each stop, to the quarter hour.
  const all = walk.metres / 80 + walk.stops.length * AT_A_STOP,
    told = [...wholeTime(walk).matchAll(/(\d+) (hour|minute)/g)].reduce((n, [, a, unit]) => n + +a * (unit === 'hour' ? 60 : 1), 0)
  assert.ok(Math.abs(all - told) <= 8, `${told} minutes told, ${all.toFixed(0)} worked out`)
  assert.ok(Math.abs(walkingMinutes(walk) - walk.metres / 80) <= 1)
})

test('no walk goes through a building, and none leaves the land', () => {
  for (const one of everyLeg)
    for (const [i, step] of one.leg.run.steps.entries()) {
      if (!step.foot) continue
      const line = sampled(pairs(step.line), 3)
      assert.ok(!line.some((p) => buildings.some((ring) => inside(p, ring))), `${nameOf(one)}, step ${i + 1} crosses a building`)
      assert.ok(line.every(ashore), `${nameOf(one)}, step ${i + 1} leaves the land`)
    }
})

test('left and right in the directions agree with the line on the map', () => {
  let turns = 0,
    sides = 0
  for (const one of everyLeg)
    one.leg.steps.forEach((step, i) => {
      const line = sampled(pairs(one.leg.run.steps[i].line)),
        told = `${nameOf(one)}, step ${i + 1}: ${step.say}`
      const turn = /^Turn (left|right)\b/.exec(step.say)
      if (turn && i) {
        const was = sampled(pairs(one.leg.run.steps[i - 1].line)),
          // On foot a corner is a few steps wide; a cart takes twenty metres over it.
          [skip, on] = one.leg.run.steps[i].foot ? [0, 4] : [2, 10],
          end = line.length - 1,
          by = turnFrom(compass(was.at(-1 - on / 2) ?? was[0], was.at(-1)!), compass(line[Math.min(skip, end - 1)], line[Math.min(on, end)]))
        assert.ok(turn[1] === 'right' ? by > 15 && by < 178 : by < -15 && by > -178, `${told} (turns ${by.toFixed(0)} degrees)`)
        turns++
      }
      const beside = /with the road on your (left|right)/.exec(step.say)
      if (beside) {
        // The first part may be the crossing that puts the road on that side.
        const part = line.slice(Math.floor(line.length * 0.4), -1)
        const on = part.map((p, k) => {
          const next = part[k + 1] ?? line.at(-1)!,
            road = roads.map((r) => nearest(p, r.line)).sort((a, b) => a.off - b.off)[0]
          return (next[0] - p[0]) * (road.at[1] - p[1]) - (next[1] - p[1]) * (road.at[0] - p[0]) > 0 ? 'left' : 'right'
        })
        const right = on.filter((s) => s === beside[1]).length / on.length
        assert.ok(right >= 0.7, `${told} (${Math.round(right * 100)}% of the way)`)
        sides++
      }
    })
  assert.ok(turns >= 10 && sides >= 15, `${turns} turns and ${sides} sides checked`)
})

const TURN = /(?:\b(?:[Tt]urn|then|and|[Gg]o)|,) (left|right)\b(?:(?: again)? (?:on|onto|into) (?:the )?((?:[A-Z]\w+ ?)+))?/g
type Turn = { side: string; street: string; at: number }
const turnsIn = (text: string): Turn[] => [...text.matchAll(TURN)].map((m) => ({ side: m[1], street: (m[2] ?? '').trim(), at: m.index }))
const same = (a: string, b: string) => !!a && !!b && (a.startsWith(b) || b.startsWith(a))
/** Where a line crosses the middle of a street, as places in the line. */
const crossings = (at: XY[]) =>
  at.flatMap((p, i) => {
    const q = at[i + 1]
    if (!q) return []
    const over = roads.some(({ line }) =>
      line.slice(1).some((b, k) => {
        const a = line[k],
          s = (u: XY, v: XY, w: XY) => Math.sign((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]))
        return s(p, q, a) !== s(p, q, b) && s(a, b, p) !== s(a, b, q)
      }),
    )
    return over ? [i] : []
  })
/** The first corner after a place in a line: how far it turns from the way the line ran there. */
function cornerAfter(at: XY[], from: number, was = compass(at[from], at[Math.min(from + 2, at.length - 1)])) {
  for (let i = from + 1; i < at.length - 4; i++) {
    const by = turnFrom(was, compass(at[i], at[Math.min(i + 8, at.length - 1)]))
    if (Math.abs(by) > 45 && Math.abs(by) < 150) return { by, i: i + 8 }
  }
  return null
}
// The line from a cart begins in the middle of the street, not on the sidewalk where the words begin.
const NOT_MEASURED = ['cart, village to palmerin, step 3']

test('a turn in the middle of a step is the corner that the words describe', () => {
  let checked = 0
  for (const one of everyLeg)
    one.leg.steps.forEach((step, i) => {
      if (NOT_MEASURED.includes(`${nameOf(one)}, step ${i + 1}`)) return
      const { steps } = one.leg.run,
        before = i ? sampled(pairs(steps[i - 1].line), 1).slice(-14) : [],
        // A turn at the end of a step is the corner between it and the next one.
        at = [...before, ...sampled(pairs(steps[i].line), 1), ...(steps[i + 1] ? sampled(pairs(steps[i + 1].line), 1).slice(1, 40) : [])]
      const ends = before.length + sampled(pairs(steps[i].line), 1).length
      let from = 0
      for (const t of turnsIn(step.say)) {
        const told = `${nameOf(one)}, step ${i + 1}: ${step.say}`
        let corner: { by: number; i: number } | null = null
        if (t.at === 0) corner = cornerAfter(at, Math.max(0, before.length - 12))
        else if (/\b(cross|crosswalk|over)\b/i.test(step.say.slice(0, t.at))) {
          // After a crossing: the first corner on the far side of the last street crossed before a turn.
          for (const c of crossings(at).filter((c) => c >= from)) {
            corner = cornerAfter(at, c)
            if (corner) break
          }
        } else {
          // Otherwise the next corner after which the line runs beside the street that is named. With no name it is the next corner, or the last one if the step ends with the turn. Turning around is not a corner.
          const bends = at.map((_, c) => (c < 5 || c > at.length - 6 ? 0 : turnFrom(compass(at[Math.max(0, c - 8)], at[c]), compass(at[c], at[Math.min(at.length - 1, c + 8)])))),
            found: { by: number; i: number }[] = []
          bends.forEach((by, c) => {
            if (Math.abs(by) < 45 || bends.some((b, u) => Math.abs(b) >= 150 && Math.abs(u - c) < 12)) return
            const last = found.at(-1)
            if (!last || c - last.i > 6 || Math.sign(by) !== Math.sign(last.by)) found.push({ by, i: c })
            else if (Math.abs(by) > Math.abs(last.by)) Object.assign(last, { by, i: c })
          })
          const next = found.filter((c) => c.i >= from && (!t.street || roads.some((r) => same(r.name, t.street) && nearest(at[Math.min(at.length - 1, c.i + 14)], r.line).off < 16)))
          corner = (step.say.length - t.at < 40 && !t.street ? next.filter((c) => c.i <= ends + 14).at(-1) : next[0]) ?? null
        }
        assert.ok(corner, `${told} (no corner found)`)
        assert.equal(corner.by > 0 ? 'right' : 'left', t.side, `${told} (turns ${corner.by.toFixed(0)} degrees)`)
        const onto = at[Math.min(at.length - 1, corner.i + 25)]
        if (t.street) assert.ok(roads.some((r) => r.name === t.street && nearest(onto, r.line).off < 16), `${told} (the line does not turn onto ${t.street})`)
        from = corner.i + 1
        checked++
      }
    })
  assert.ok(checked >= 40, `${checked} turns checked`)
})

/** Whether the spoken turns come in this order among the written ones, on the same streets to the same side. */
const met = (spoken: Turn[], written: Turn[]) => {
  let i = 0
  return spoken.every((t) => {
    while (i < written.length && !(written[i].side === t.side && (!t.street || same(written[i].street, t.street) || (!written[i].street && !written.some((w) => same(w.street, t.street)))))) i++
    return i++ < written.length
  })
}

test('the spoken directions turn the way the written ones do', () => {
  let checked = 0
  for (const one of everyLeg) {
    const written = one.leg.steps.flatMap((s) => turnsIn(s.say)),
      spoken = turnsIn(one.leg.audio)
    // The clip may leave a turn out. It may not add one, or give another side or another order.
    assert.ok(met(spoken, written), `${nameOf(one)}: ${one.leg.audio}\nwritten: ${written.map((t) => `${t.side} ${t.street}`).join(', ')}`)
    checked += spoken.length
  }
  assert.ok(checked >= 35, `${checked} turns checked`)
})

test('compass words and sides in the copy agree with the coordinates', () => {
  let checked = 0
  for (const s of stops) {
    const stand = metres(places[s.slug].stand)
    // "The east sidewalk of Davis Boulevard": the spot lies on that side of the street.
    for (const [, wind, street] of [s.stand.say, ...s.audio].join(' ').matchAll(/\b[Tt]he (north|northeast|east|southeast|south|southwest|west|northwest) sidewalk of ((?:[A-Z]\w+ ?)+)/g)) {
      const road = roads
        .filter((r) => same(r.name, street.trim()))
        .map((r) => nearest(stand, r.line))
        .sort((a, b) => a.off - b.off)[0]
      assert.ok(road, `${s.slug}: no street ${street}`)
      const off = Math.abs(turnFrom(winds.indexOf(wind as (typeof winds)[number]) * 45, compass(road.at, stand)))
      assert.ok(off <= 45, `${s.slug} says the ${wind} sidewalk of ${street}, and it is off by ${off.toFixed(0)} degrees`)
      checked++
    }
    // The way to look at each cue is worked out; words of its own must not say otherwise.
    s.cues.forEach((c, i) => {
      const side = /\b(?:go|turn|look|to your|on your) (left|right)\b/i.exec(`${c.title} ${c.text}`)?.[1]
      if (!c.toward || !side) return
      const where = tourMap.spots[s.slug].cues[i]
      assert.ok(where.includes(side.toLowerCase()), `${s.slug}: "${c.title} ${c.text}" but the page says ${where}`)
      checked++
    })
    assert.ok(Math.abs(turnFrom(bearing(places[s.slug].stand, places[s.slug].face), tourMap.spots[s.slug].facing)) < 1)
  }
  assert.ok(checked >= 10, `${checked} checked`)
})

test('the copy has no dashes, folio numbers or folder names', () => {
  const written = [
    ...stops.map((s) => JSON.stringify(s)),
    ...everyLeg.map(({ leg }) => JSON.stringify({ ...leg, run: undefined })),
    JSON.stringify([cover, learn, closing, before, carts, sit, detours]),
    ...['src/app/tour/page.tsx', ...['tour', 'screens', 'map', 'plan', 'photos', 'voice', 'where'].map((f) => `src/components/tour/${f}.tsx`)].map((f) => readFileSync(f, 'utf8')),
  ]
  for (const text of written) {
    assert.doesNotMatch(text, /[\u2014\u2013]/)
    assert.doesNotMatch(text.replace(/ast-\d+|https?:[^"\s]+|\/\d+\b/g, ''), /\b\d{10}\b/)
    assert.doesNotMatch(text, /street-view/i)
    assert.doesNotMatch(text, /delve|nestled|rich tapestry|testament to|step back in time|rich history|vibrant/i)
  }
  assert.ok(learn.length >= 3 && learn.length <= 4)
})

test('old addresses open the places they named', () => {
  const was: Record<number, StopSlug> = { 1: 'bridges', 2: 'tampa-general', 3: 'villa-de-leon', 4: 'administration-building', 5: 'aegean-avenue', 6: 'palace-of-florence', 7: 'mirasol', 8: 'west-davis', 9: 'merry-makers', 10: 'coliseum', 11: 'country-club', 12: 'yacht-club', 13: 'seaplane-basin', 14: 'airport', 15: 'village', 16: 'palmerin', 17: 'roy-jenkins-pool', 18: 'marjorie-park' }
  for (const [n, slug] of Object.entries(was)) {
    assert.equal(wasStop(+n), slug)
    assert.deepEqual(screenAt('#stop-' + n), { at: 'stop', stop: slug })
  }
  for (const slug of slugs) {
    assert.deepEqual(screenAt(addressOf({ at: 'stop', stop: slug })), { at: 'stop', stop: slug })
    assert.deepEqual(screenAt(addressOf({ at: 'walk', to: slug })), { at: 'walk', to: slug })
  }
  assert.deepEqual(screenAt(addressOf({ at: 'walk', to: 'start' })), { at: 'walk', to: 'start' })
  assert.deepEqual(screenAt('#finish'), { at: 'finish' })
  for (const nothing of ['', '#', '#stop-19', '#nowhere', '#walk-nowhere', '#%E0%A4%A']) assert.deepEqual(screenAt(nothing), { at: 'overview' }, nothing)
  assert.equal(modeFor({ at: 'stop', stop: 'airport' }, 'walk'), 'cart')
  assert.equal(modeFor({ at: 'stop', stop: 'mirasol' }, 'walk'), 'walk')
})

test('distances and Google directions', () => {
  assert.equal(distance(6), '20 feet')
  assert.equal(distance(161), '550 feet')
  assert.equal(distance(1609), '1 mile')
  assert.equal(distance(4792), '3 miles')
  assert.equal(directionsTo([-82.45, 27.93]), 'https://www.google.com/maps/dir/?api=1&destination=27.93,-82.45&travelmode=walking')
  assert.match(directionsTo(places.airport.stand, 'cart'), /travelmode=driving$/)
})

test('the shade that is promised is there', () => {
  const { trees } = JSON.parse(readFileSync('data/scene/trees-2026.json', 'utf8')) as { trees: { at: XY; height: number; radius: number }[] }
  const tall = trees.filter((t) => t.height >= 4).map((t) => ({ at: metres(t.at), r: t.radius }))
  const cells = new Map<string, typeof tall>(),
    cell = (x: number, y: number) => `${Math.floor(x / 20)},${Math.floor(y / 20)}`
  for (const t of tall) cells.set(cell(...t.at), [...(cells.get(cell(...t.at)) ?? []), t])
  const shaded = ([x, y]: XY) => [-20, 0, 20].some((i) => [-20, 0, 20].some((j) => cells.get(cell(x + i, y + j))?.some((t) => Math.hypot(t.at[0] - x, t.at[1] - y) < t.r)))
  const share = (legs: readonly { steps: readonly { line: Flat }[] }[]) => {
    const along = legs.flatMap((l) => l.steps.flatMap((s) => sampled(pairs(s.line), 2)))
    return along.filter(shaded).length / along.length
  }
  const all = share(tourMap.walk.legs)
  assert.ok(all > 0.28 && all < 0.4, `${Math.round(all * 100)}% of the walk is under trees, and the page says about a third`)
  for (const to of ['bridges', 'west-davis']) assert.ok(share(tourMap.walk.legs.filter((l) => l.to === to)) < 0.2, to)
  assert.match(before.find((b) => b.title === 'Shade')!.text, /About a third/)
})

test('speech helpers split sentences and prefer an English voice', () => {
  assert.deepEqual(splitSentences('One. Two! Three?'), ['One.', 'Two!', 'Three?'])
  const voices = [
    { name: 'French', lang: 'fr-FR', default: false, localService: true, voiceURI: 'fr' },
    { name: 'Google US English', lang: 'en-US', default: true, localService: false, voiceURI: 'en' },
  ] as SpeechSynthesisVoice[]
  assert.equal(pickEnglishVoice(voices)?.name, 'Google US English')
})

test('an initial or a short title is not read as the end of a sentence', () => {
  assert.deepEqual(splitSentences('It was D. P. Davis. He came from St. Petersburg. A. W. Tillinghast did not.'), ['It was D. P. Davis.', 'He came from St. Petersburg.', 'A. W. Tillinghast did not.'])
  const said = [...stops.flatMap((s) => s.audio), ...[...routeOf('walk').legs, ...routeOf('cart').legs].flatMap((l) => l.audio)]
  for (const text of said) for (const part of splitSentences(text)) assert.doesNotMatch(part, /\b([A-Z]|St|Mr|Mrs|Dr|Jr)\.$/, part)
})

const signed = (n: string) => n.replace('Boulevard', 'Blvd').replace('Avenue', 'Ave').replace('Street', 'St').replace('Drive', 'Dr').replace('Place', 'Pl')
/** Streets that are too short for their names at the scale of the map. Nothing else is let off. */
const NO_ROOM: Record<string, string[]> = {
  'walk, marjorie-park to tampa-general': ['Arbor Place'],
  'short, marjorie-park to bridges': ['Arbor Place'],
  'cart, coliseum to country-club': ['Itasca Avenue'],
  'cart, country-club to airport': ['Itasca Avenue', 'Bosphorous Avenue'],
  'cart, yacht-club to village': ['East Davis Boulevard'],
}
const size = { w: 390, h: 367 }
const drawnFor = (leg: RouteLeg) => {
  const scene = legScene(leg)
  return renderToStaticMarkup(createElement(Plan, { scene, view: fitted(scene, size), size }))
}

test('the map of a walk or a drive names the streets in its directions', () => {
  for (const one of everyLeg) {
    const drawn = new Set([...drawnFor(one.leg).matchAll(/<textPath[^>]*>([^<]+)</g)].map((m) => m[1])),
      missing = namedIn(one.leg.steps.map((s) => s.say).join(' ')).filter((n) => !drawn.has(n) && !drawn.has(signed(n)))
    assert.deepEqual(missing, NO_ROOM[nameOf(one)] ?? [], `${nameOf(one)}: ${missing.join(', ')} not on its map`)
  }
})

test('a street name on a map is on its own street or close beside it', () => {
  let checked = 0
  for (const one of everyLeg)
    for (const w of [360, 390, 430]) {
      const size = { w, h: 367 },
        scene = legScene(one.leg),
        view = fitted(scene, size),
        svg = renderToStaticMarkup(createElement(Plan, { scene, view, size }))
      for (const [, line, name] of svg.matchAll(/<path id="[^"]*" d="([^"]+)" fill="none"[^>]*>(?:<\/path>)?<text [^>]*><textPath[^>]*>([^<]+)</g)) {
        const own = roads.filter((r) => r.name === name || signed(r.name) === name),
          at = pairs(line.match(/-?[\d.]+/g)!.map(Number)).map(([x, y]): XY => [(x - size.w / 2) / view.k + view.x, view.y - (y - size.h / 2) / view.k])
        assert.ok(own.length, name)
        const off = Math.max(...at.map((p) => Math.min(...own.map((r) => nearest(p, r.line).off))))
        assert.ok(off < 110, `${nameOf(one)}, ${w} wide: ${name} is ${off.toFixed(0)} meters from its street`)
        checked++
      }
    }
  assert.ok(checked > 300, `${checked} names checked`)
})

test('the map of a walk draws the building it leaves and the one it goes to', () => {
  const shapeOf = (ring: Flat) => `M${ring[0]} ${ring[1]}`
  for (const one of everyLeg) {
    const svg = drawnFor(one.leg)
    for (const spot of [one.leg.from, one.leg.to]) if (spot !== 'start' && spot !== 'bridges') for (const ring of tourMap.spots[spot].subject) assert.ok(svg.includes(shapeOf(ring)), `${nameOf(one)} leaves out ${spot}`)
  }
})

test('a recording for the walk is not played on the cart loop', () => {
  const ids = (mode: 'walk' | 'cart') => routeOf(mode).legs.map((leg) => legClip(leg, mode).id)
  assert.deepEqual(ids('walk').filter((id) => ids('cart').includes(id)), [])
  assert.equal(legClip(walk.legs[7], 'walk').id, 'palace-of-florence-to-mirasol')
})
