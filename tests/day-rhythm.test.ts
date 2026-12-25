import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  active,
  activity,
  boatAway,
  boatFade,
  boatsOut,
  fade,
  illustrative,
  kindNotes,
  kinds,
  lampsOn,
  litHabits,
  litShare,
  omitted,
  patterns,
  presence,
  threshold,
  windowLit,
  type Basis,
  type Kind,
  type Lit,
} from '../src/atlas/day-rhythm'
import { instantOf, wallOf, type Wall } from '../src/atlas/clock'
import { rig } from '../src/atlas/light'
import { sunAt } from '../src/atlas/sky'
import { sunDay } from '../src/atlas/sun-times'

const MINUTE = 60000,
  HOUR = 3600000
const at = (year: number, month: number, day: number, hour = 0, minute = 0) => instantOf({ year, month, day, hour, minute } as Wall)
// A week in December 2026: Monday the 14th to Sunday the 20th. And one in June, on daylight time.
const monday = at(2026, 12, 14),
  saturday = at(2026, 12, 19),
  june = at(2026, 6, 15)
const bases: Basis[] = ['from research', 'described by Seb', 'plausible assumption']
const seeds = Array.from({ length: 2000 }, (_, i) => i * 7919 + 13)

test('day rhythm: every pattern in the brief is in the schedule with the basis the brief gives it', () => {
  const basis = Object.fromEntries(patterns.map((p) => [p.name, p.basis]))
  assert.deepEqual(basis, {
    'Early morning': 'plausible assumption',
    'Weekday traffic': 'described by Seb',
    Lunch: 'described by Seb',
    'Working hours': 'plausible assumption',
    'Older residents': 'described by Seb',
    Afternoon: 'plausible assumption',
    'Cruise departures': 'plausible assumption',
    // Not in the brief's list of patterns: what its port milestone describes, cruise arrivals around 7 AM and
    // the port's working vessels, with no basis given.
    'Cruise arrivals': 'plausible assumption',
    'Port traffic': 'plausible assumption',
    Sunset: 'from research',
    'Sunset helicopter tours': 'described by Seb',
    Evening: 'plausible assumption',
    Night: 'plausible assumption',
    'Tampa General': 'plausible assumption',
    'Ordinary daytime': 'plausible assumption',
    'Yacht club racing': 'described by Seb',
    // The people who stay at one place (life/places.ts): where the places are is measured, and who is there when is a choice.
    'People in places': 'plausible assumption',
  })
  const of = (name: string) => patterns.find((p) => p.name === name)!
  // The two patterns the brief gives two bases.
  assert.deepEqual(of('Sunset').also, { basis: 'described by Seb', of: 'the same pattern' })
  assert.equal(of('Older residents').also?.basis, 'plausible assumption')
  assert.match(of('Older residents').also!.of, /timing/)
  // The two the owner asked for after seeing the map, on 2026-12-21: what he described is his, and how it is drawn is a choice.
  assert.equal(of('Sunset helicopter tours').also?.basis, 'plausible assumption')
  assert.match(of('Sunset helicopter tours').also!.of, /the hours, the route/)
  assert.match(of('Sunset helicopter tours').note, /No operator, timetable or route was read/)
  assert.deepEqual(of('Tampa General').also, { basis: 'described by Seb', of: 'that helicopters land on the building and take off again' })
  assert.match(of('Tampa General').note, /far more often than air ambulances fly/)
  // Weekday traffic has the shape the brief describes for a count that is not in the repository: the levels are a choice.
  assert.equal(of('Weekday traffic').also?.basis, 'plausible assumption')
  assert.match(of('Weekday traffic').note, /not in this repository/)
  assert.match(of('Weekday traffic').note, /No school bus/)
  // Where the brief gives none, the pattern says so and is held as the weakest.
  for (const p of patterns) if (p.unstated) assert.equal(p.basis, 'plausible assumption', p.name)
  assert.deepEqual(
    patterns.filter((p) => p.unstated).map((p) => p.name),
    ['Afternoon', 'Cruise departures', 'Cruise arrivals', 'Port traffic', 'Tampa General', 'Ordinary daytime'],
  )
  for (const p of patterns) {
    assert.ok(bases.includes(p.basis), p.name)
    assert.ok(p.note.length > 20 && p.drives.length > 5, p.name)
    assert.ok(['applied today', 'data only', 'not drawn'].includes(p.applied))
    assert.ok(!(p.note + p.drives + (p.rule ?? '')).includes('\u2014'), 'no em dash')
    for (const b of p.bumps) {
      assert.ok(kinds.includes(b.kind))
      assert.ok(b.level > 0 && b.level <= 1)
      assert.ok(b.to - b.from >= 2 * b.ramp, `${p.name}: the ramps fit in the window`)
      // A rise by the clock lies inside one day and clear of the hour the clocks change at,
      // so neither midnight nor a change of the clocks makes anything jump.
      if (!b.anchor) assert.ok(b.from >= 4 * 60 && b.to <= 23 * 60, `${p.name}: ${b.from} to ${b.to}`)
    }
  }
  assert.equal(new Set(patterns.map((p) => p.key)).size, patterns.length)
  // The port's ships are drawn, by their own timetable (life/shipping.ts) and not as levels, and say what is a choice.
  for (const name of ['Cruise departures', 'Cruise arrivals', 'Port traffic']) {
    assert.equal(of(name).applied, 'applied today', name)
    assert.equal(of(name).bumps.length, 0, name)
    assert.match(of(name).note, /No (sailing|arrival|port) schedule was read/, name)
  }
  assert.match(of('Cruise departures').note, /3 to 4 PM/)
  assert.match(of('Cruise arrivals').note, /around 7 AM/)
  assert.match(of('Cruise departures').rule!, /ever drawn in Seddon or Garrison Channel/)
  // Racing is drawn in the windows the brief gives, which are kept with the boats and not as levels; never from the moon.
  assert.equal(of('Yacht club racing').bumps.length, 0)
  assert.match(of('Yacht club racing').note, /calendar was not read/)
  assert.match(of('Yacht club racing').rule!, /never computed from the moon/)
  // What is left off the map is named, with the reason.
  assert.deepEqual(
    omitted.map((o) => o.name),
    ['Construction activity', 'School buses and school drop-off', 'The Gasparilla invasion'],
  )
  assert.match(omitted[0].why, /no such lot/)
  assert.match(omitted[2].why, /Seddon Channel/)
  assert.match(omitted[2].why, /January 30, 2027/)
  for (const o of omitted) assert.ok(!o.why.includes('\u2014'), 'no em dash')
  assert.equal(of('Working hours').applied, 'data only')
  // Golf carts never on the bridges: the rule is carried with the pattern that has carts.
  assert.match(of('Afternoon').rule!, /never drawn on the bridges/)
  for (const kind of kinds) assert.ok(kindNotes[kind].length > 10)
  assert.match(kindNotes.cart, /never on the bridges/)
  assert.match(illustrative, /illustrative/)
  assert.match(illustrative, /not counts/)
})

test('day rhythm: the research note lists the same patterns, bases and uses as the schedule', () => {
  const doc = readFileSync(join(__dirname, '..', 'docs', '3d-atlas-animation-research.md'), 'utf8')
  assert.ok(!doc.includes('\u2014'), 'no em dash')
  const section = doc.slice(doc.indexOf('## The daily patterns'), doc.indexOf('### Left out'))
  const rows = section
    .split('\n')
    .filter((line) => line.startsWith('| ') && !line.startsWith('| Pattern') && !line.startsWith('|---'))
    .map((line) => line.split('|').map((cell) => cell.trim()))
  assert.equal(rows.length, patterns.length)
  rows.forEach((cells, i) => {
    const p = patterns[i]
    assert.equal(cells[1], p.name)
    assert.equal(cells[2], p.basis, p.name)
    assert.equal(cells[3], p.also ? `${p.also.basis} (${p.also.of})` : '', p.name)
    assert.equal(cells[4], p.applied, p.name)
  })
  // What is left out is named in both, and the page's own line is quoted word for word.
  for (const o of omitted) assert.ok(doc.toLowerCase().includes(o.name.toLowerCase()), o.name)
  assert.ok(doc.includes(illustrative))
  // Map life is built: the note no longer says otherwise.
  assert.doesNotMatch(doc, /has not been built/)
  assert.match(doc, /src\/atlas\/life/)
  // The shares the note quotes are the schedule's.
  assert.equal(boatsOut.weekday, 0.1)
  assert.equal(boatsOut.weekend, 0.22)
  assert.equal(fade, 6000)
})

test('day rhythm: activity is a share from 0 to 1 that moves smoothly through a week', () => {
  for (const start of [monday, june]) {
    for (const kind of kinds) {
      let last = activity(kind, start),
        most = 0
      for (let ms = start + MINUTE; ms <= start + 7 * 24 * HOUR; ms += MINUTE) {
        const now = activity(kind, ms)
        assert.ok(now >= 0 && now <= 1, `${kind}: ${now}`)
        most = Math.max(most, Math.abs(now - last))
        last = now
      }
      // No step anywhere, midnight and the weekend's edges included: under 4% of the scale a minute.
      assert.ok(most < 0.04, `${kind} moved ${most} in a minute`)
    }
  }
  // The same instant always gives the same level, whatever was asked before.
  const when = at(2026, 12, 16, 12, 30)
  const first = kinds.map((kind) => activity(kind, when))
  activity('car', at(2026, 6, 1, 3))
  activity('boat', at(2027, 1, 30, 12))
  assert.deepEqual(
    kinds.map((kind) => activity(kind, when)),
    first,
  )
  // Across the two nights the clocks change, nothing jumps either.
  for (const night of [at(2026, 3, 8), at(2026, 11, 1)])
    for (const kind of kinds) {
      let last = activity(kind, night - 2 * HOUR)
      for (let ms = night - 2 * HOUR; ms <= night + 6 * HOUR; ms += MINUTE) {
        const now = activity(kind, ms)
        assert.ok(Math.abs(now - last) < 0.04, `${kind} at ${wallOf(ms).hour}:${wallOf(ms).minute}`)
        last = now
      }
    }
})

test('day rhythm: the hours follow the patterns, and a weekday differs from a weekend', () => {
  const wed = (hour: number, minute = 0) => at(2026, 12, 16, hour, minute),
    sat = (hour: number, minute = 0) => at(2026, 12, 19, hour, minute)
  // Weekday traffic, in the shape the brief describes: a morning peak around 7:15, an evening
  // peak from 4 to 6 PM that is the day's highest, midday at 60 to 70 percent of it, still going
  // at 8 PM, quiet after 9 PM and from 2 to 5 AM.
  assert.ok(activity('car', wed(7, 15)) > 0.75)
  assert.ok(activity('car', wed(7, 15)) > activity('car', wed(6, 30)) && activity('car', wed(7, 15)) > activity('car', wed(8, 15)))
  for (const hour of [16, 17]) assert.ok(activity('car', wed(hour, 30)) > 0.88 && activity('car', wed(hour, 30)) > activity('car', wed(7, 15)))
  for (const hour of [10, 11, 12, 13, 14]) {
    const share = activity('car', wed(hour, 30)) / activity('car', wed(17))
    assert.ok(share >= 0.6 && share <= 0.7, `${hour}:30 is ${(share * 100).toFixed(0)}% of the evening peak`)
  }
  assert.ok(activity('car', wed(20)) > 0.35)
  for (const hour of [2, 3, 4]) assert.ok(activity('car', wed(hour, 30)) < 0.08)
  // A weekend has no commute, starts later and peaks lower. That is an assumption, not the described count.
  assert.ok(activity('car', sat(7, 15)) < 0.1)
  assert.ok(activity('car', sat(8)) < 0.4)
  assert.ok(activity('car', sat(17, 30)) < activity('car', wed(17, 30)) && activity('car', sat(17, 30)) > activity('car', sat(10)))
  // Lunch fills the Village on any day, and sends more to the hospital than the mid-afternoon does.
  for (const day of [wed, sat]) {
    assert.ok(activity('village', day(12, 30)) > 0.8)
    assert.ok(activity('village', day(12, 30)) > activity('village', day(15, 30)))
    assert.ok(activity('hospital', day(12, 30)) > activity('hospital', day(15, 30)))
    // Dinner, then quieter.
    assert.ok(activity('village', day(19)) > 0.7)
    assert.ok(activity('village', day(22, 30)) < 0.1)
  }
  // Early walkers, and again mid-morning and in the late afternoon.
  assert.ok(activity('walker', wed(7)) > 0.5)
  assert.ok(activity('walker', wed(9, 30)) > activity('walker', wed(12, 30)))
  assert.ok(activity('walker', wed(16, 45)) > activity('walker', wed(14)))
  // Crews on a weekday only, and never many.
  assert.ok(activity('crew', wed(11)) > 0.3 && activity('crew', wed(11)) <= 0.35)
  assert.equal(activity('crew', sat(11)), 0)
  assert.equal(activity('crew', wed(19)), 0)
  // More boats under way at a weekend, morning and afternoon.
  assert.ok(activity('boat', sat(8)) > activity('boat', wed(8)))
  assert.ok(activity('boat', sat(15)) > activity('boat', wed(15)))
  // Shift changes at the hospital, which never goes quiet.
  assert.ok(activity('hospital', wed(19)) > activity('hospital', wed(21)))
  assert.ok(activity('hospital', sat(7)) > activity('hospital', sat(10)))
  assert.ok(activity('hospital', wed(3)) >= 0.15)
  // Night, for example 9 PM, and the small hours: few cars, few people, still boats.
  for (const day of [wed, sat]) {
    assert.ok(activity('car', day(21)) < 0.1)
    assert.ok(activity('walker', day(21)) < 0.05)
    assert.ok(activity('boat', day(21)) < 0.05)
    assert.equal(activity('cart', day(21)), 0)
    assert.ok(activity('car', day(3)) < 0.1)
    assert.equal(activity('beachgoer', day(3)), 0)
  }
  // Helicopters at the hospital at any hour, most by day, and never a schedule.
  for (let hour = 0; hour < 24; hour++) {
    const level = activity('helicopter', wed(hour))
    if (hour < 6 || hour >= 22) assert.equal(level, 0.35)
    else if (hour >= 8 && hour <= 20) assert.ok(level > 0.84 && level < 0.86, `${hour}: ${level}`)
    else assert.ok(level >= 0.35 && level < 0.86)
  }
  // Tours only about the sunset: none at noon or at night, most of the places in the hour before it.
  for (const day of [wed, sat]) {
    for (const hour of [0, 6, 9, 12, 14, 19, 22]) assert.equal(activity('tour', day(hour)), 0)
    assert.ok(activity('tour', day(17)) > 0.85)
  }
})

test('day rhythm: the sunset pattern follows the computed sunset of the date, not a clock time', () => {
  const winter = sunDay({ year: 2026, month: 12, day: 19 }).sunset!,
    summer = sunDay({ year: 2026, month: 6, day: 20 }).sunset!
  assert.equal(wallOf(winter).hour, 17)
  assert.equal(wallOf(summer).hour, 20)
  for (const sunset of [winter, summer]) {
    // Busiest in the half hour before the sun sets, with boats at anchor, and over soon after.
    assert.ok(activity('beachgoer', sunset - 20 * MINUTE) > 0.85)
    assert.ok(activity('anchored', sunset - 20 * MINUTE) > 0.65)
    assert.equal(activity('beachgoer', sunset - 3 * HOUR), 0)
    assert.equal(activity('beachgoer', sunset + 45 * MINUTE), 0)
    assert.equal(activity('anchored', sunset + 45 * MINUTE), 0)
    assert.ok(activity('beachgoer', sunset - 20 * MINUTE) > activity('beachgoer', sunset - 70 * MINUTE))
  }
  // At 6 PM the beach is past it in December and has not begun in June.
  assert.ok(activity('beachgoer', at(2026, 12, 19, 18, 30)) === 0)
  assert.equal(activity('beachgoer', at(2026, 6, 20, 18, 0)), 0)
  assert.ok(activity('beachgoer', at(2026, 6, 20, 20, 0)) > 0.85)
  assert.equal(activity('beachgoer', at(2026, 12, 19, 20, 0)), 0)
})

test('day rhythm: each thing has a fixed threshold, and fades in and out instead of popping', () => {
  // Thresholds are fixed, spread evenly, and differ by salt.
  const marks = seeds.map((seed) => threshold(seed))
  assert.deepEqual(
    marks,
    seeds.map((seed) => threshold(seed)),
  )
  assert.ok(marks.every((m) => m >= 0 && m < 1))
  for (let tenth = 0; tenth < 10; tenth++) {
    const share = marks.filter((m) => m >= tenth / 10 && m < (tenth + 1) / 10).length / marks.length
    assert.ok(share > 0.07 && share < 0.13, `tenth ${tenth} holds ${share}`)
  }
  assert.ok(seeds.filter((seed) => threshold(seed) !== threshold(seed, 1)).length > seeds.length * 0.99)
  // The share that are active is the level.
  for (const level of [0, 0.1, 0.35, 0.8, 1]) {
    const share = seeds.filter((seed) => active(seed, level)).length / seeds.length
    assert.ok(Math.abs(share - level) < 0.04, `${share} active at ${level}`)
  }
  // More activity never sends anything home: whatever is active stays active as the level rises.
  for (const seed of seeds.slice(0, 200)) if (active(seed, 0.3)) assert.ok(active(seed, 0.6))

  // Presence is 0 or 1 almost always, and in between only for a few seconds as a thing comes or goes.
  const kind: Kind = 'village'
  const from = at(2026, 12, 16, 10, 30),
    to = at(2026, 12, 16, 15, 0)
  let checked = 0
  for (const seed of seeds.slice(0, 60)) {
    let last = presence(seed, kind, from),
      fading = 0,
      changes = 0
    for (let ms = from + 500; ms <= to; ms += 500) {
      const now = presence(seed, kind, ms)
      assert.ok(now >= 0 && now <= 1)
      // Half a second moves it by at most a fifth: a fade of six seconds, eased, and never a jump.
      assert.ok(Math.abs(now - last) < 0.2, `seed ${seed} jumped ${Math.abs(now - last)}`)
      if (now > 0 && now < 1) fading++
      if ((now === 0) !== (last === 0)) changes++
      last = now
    }
    // Lunch rises once and falls once, so a thing comes at most once and goes at most once.
    assert.ok(changes <= 2, `seed ${seed} came and went ${changes} times`)
    assert.ok(fading * 500 <= 2 * fade + 1000, `seed ${seed} was fading for ${fading * 0.5} s`)
    if (changes) checked++
  }
  assert.ok(checked > 20, 'many of them come for lunch and leave after')
  // Settled, presence is what `active` says of the level then.
  const noon = at(2026, 12, 16, 12, 40)
  for (const seed of seeds.slice(0, 300)) {
    const there = presence(seed, kind, noon)
    assert.ok(there === 0 || there === 1)
  }
  const share = seeds.filter((seed) => presence(seed, kind, noon) === 1).length / seeds.length
  assert.ok(Math.abs(share - activity(kind, noon)) < 0.04)
  // Going backward through the same times gives the same values: nothing is accumulated.
  const times = Array.from({ length: 400 }, (_, i) => from + i * 37000)
  const forward = times.map((ms) => presence(seeds[5], kind, ms))
  const backward = [...times].reverse().map((ms) => presence(seeds[5], kind, ms))
  assert.deepEqual(backward.reverse(), forward)
})

test('day rhythm: windows are dark by day, most are lit in the evening and few after midnight', () => {
  const kindsLit: Lit[] = ['home', 'shop', 'hospital']
  // A December day and a June day, minute by minute.
  for (const start of [saturday, at(2026, 6, 20)]) {
    for (const kind of kindsLit) {
      let last = litShare(start, kind)
      for (let ms = start; ms < start + 24 * HOUR; ms += MINUTE) {
        const share = litShare(ms, kind)
        assert.ok(share >= 0 && share <= 1)
        // The lights come on over the half hour the sky takes to darken: under a twentieth a minute, never a step.
        assert.ok(Math.abs(share - last) < 0.05, `${kind} stepped at ${wallOf(ms).hour}:${wallOf(ms).minute}`)
        // None by day. A room is dark a little before the sun is down, some twenty minutes in December.
        if (sunAt(ms).elevation > 4.6) assert.equal(share, 0, `${kind} lit by day`)
        last = share
      }
    }
  }
  const dec = (hour: number, minute = 0) => at(2026, 12, 19, hour, minute)
  // High in the evening, low after midnight.
  assert.ok(litShare(dec(20), 'home') > 0.7)
  assert.ok(litShare(dec(2), 'home') < 0.1)
  assert.ok(litShare(dec(20), 'home') > 6 * litShare(dec(3), 'home'))
  // Some lights before a winter sunrise; in June the sun is up by then.
  assert.ok(litShare(dec(6, 45), 'home') > 0.25)
  assert.equal(litShare(at(2026, 6, 20, 7, 30), 'home'), 0)
  // The Village is lit through dinner and nearly dark late; the hospital never is.
  assert.ok(litShare(dec(20), 'shop') > 0.8)
  assert.ok(litShare(dec(23, 45), 'shop') < 0.15)
  for (let hour = 19; hour < 30; hour++) assert.ok(litShare(dec(hour % 24) + (hour >= 24 ? 24 * HOUR : 0), 'hospital') > 0.6)
  assert.equal(litShare(dec(12), 'hospital'), 0)
  // Each window has its own fixed threshold: the lit share is the share of windows lit.
  for (const [ms, kind] of [
    [dec(20), 'home'],
    [dec(2), 'home'],
    [dec(21), 'shop'],
    [dec(1), 'hospital'],
  ] as const) {
    const lit = seeds.filter((seed) => windowLit(seed, ms, kind)).length / seeds.length
    assert.ok(Math.abs(lit - litShare(ms, kind)) < 0.04, `${kind}: ${lit} lit of ${litShare(ms, kind)}`)
  }
  assert.ok(!seeds.some((seed) => windowLit(seed, dec(12), 'home')), 'no window is lit at noon')
  // A window lit late at night was lit all evening: lights go off in a fixed order, not at random.
  for (const seed of seeds.slice(0, 400)) if (windowLit(seed, dec(23, 30), 'home')) assert.ok(windowLit(seed, dec(21), 'home'))
  // The same window at the same time is always the same.
  assert.deepEqual(
    seeds.slice(0, 200).map((seed) => windowLit(seed, dec(22), 'home')),
    seeds.slice(0, 200).map((seed) => windowLit(seed, dec(22), 'home')),
  )
  // The habits are written as hours in order, with shares from 0 to 1.
  for (const kind of kindsLit) {
    const knots = litHabits[kind]
    for (let i = 1; i < knots.length; i++) assert.ok(knots[i][0] > knots[i - 1][0])
    assert.ok(knots.every(([minute, level]) => minute >= 0 && minute < 1440 && level >= 0 && level <= 1))
  }
})

test('day rhythm: the lamps come on with the dark, by the light rig’s own curve', () => {
  assert.equal(lampsOn(48), 0)
  assert.equal(lampsOn(0.5), 0)
  assert.equal(lampsOn(-5), 1)
  assert.equal(lampsOn(-40), 1)
  let last = lampsOn(10)
  for (let e = 10; e >= -10; e -= 0.05) {
    const on = lampsOn(e)
    assert.ok(on >= last - 1e-12, 'never dimmer as the sun goes down')
    assert.ok(on - last < 0.02, 'and never a step')
    assert.equal(on, rig({ elevation: e, azimuth: 250 }).lamps, `the rig agrees at ${e}`)
    last = on
  }
  // On and off at the right ends of the day.
  assert.equal(lampsOn(sunAt(at(2026, 12, 19, 12)).elevation), 0)
  assert.equal(lampsOn(sunAt(at(2026, 12, 19, 21)).elevation), 1)
})

test('day rhythm: a modest share of docked boats are away by day, and every boat is home at night', () => {
  for (const [start, weekend] of [
    [at(2026, 12, 16), false],
    [at(2026, 12, 19), true],
    [at(2026, 6, 17), false],
    [at(2026, 6, 20), true],
  ] as const) {
    const sunset = sunDay(wallOf(start + 12 * HOUR)).sunset!
    const limit = weekend ? boatsOut.weekend : boatsOut.weekday
    let most = 0
    const went = new Set<number>()
    for (let ms = start; ms < start + 24 * HOUR; ms += 5 * MINUTE) {
      let out = 0
      for (const seed of seeds) {
        const away = boatAway(seed, ms)
        assert.ok(away >= 0 && away <= 1)
        if (away > 0) {
          out++
          went.add(seed)
        }
      }
      const share = out / seeds.length
      most = Math.max(most, share)
      // Home before 6 AM and from half an hour after sunset: mostly still boats at the docks.
      const hour = wallOf(ms).hour
      if (hour < 6 || ms > sunset + 31 * MINUTE) assert.equal(out, 0, `boats out at ${hour}:${wallOf(ms).minute}`)
    }
    assert.ok(most > limit * 0.4, `some are out: ${most}`)
    assert.ok(most <= limit + 0.03, `never more than a modest share: ${most}`)
    assert.ok(went.size / seeds.length <= limit + 0.03)
  }
  // More go out at a weekend.
  const count = (ms: number) => seeds.filter((seed) => boatAway(seed, ms) > 0).length
  assert.ok(count(at(2026, 12, 19, 15)) > count(at(2026, 12, 16, 15)))
  // A boat that goes leaves once and comes back once, fading over a few seconds each way.
  const day = at(2026, 12, 19)
  let followed = 0
  for (const seed of seeds) {
    if (!Array.from({ length: 24 }, (_, hour) => boatAway(seed, day + hour * HOUR)).some((away) => away > 0) || followed >= 12) continue
    followed++
    let last = 0,
      turns = 0,
      fading = 0
    for (let ms = day; ms < day + 24 * HOUR; ms += 1000) {
      const away = boatAway(seed, ms)
      assert.ok(Math.abs(away - last) < 0.4, 'a second never moves it by more than part of the fade')
      if ((away > 0.5) !== (last > 0.5)) turns++
      if (away > 0 && away < 1) fading++
      last = away
    }
    assert.equal(turns, 2, 'out once and back once')
    assert.ok(fading * 1000 <= 2 * boatFade + 2000)
  }
  assert.equal(followed, 12)
  // Different boats go on different days, and the same boat does the same on the same day.
  const out = (ms: number) => seeds.filter((seed) => boatAway(seed, ms) > 0)
  const one = out(at(2026, 12, 19, 15)),
    other = out(at(2026, 12, 20, 15))
  assert.ok(one.filter((seed) => !other.includes(seed)).length > one.length / 2)
  assert.deepEqual(out(at(2026, 12, 19, 15)), one)
})
