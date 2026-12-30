import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  catalog,
  catalogCounts,
  catalogOfWaterfront,
  exploreHref,
  groups,
  inGroup,
  landmarkBySlug,
  matches,
  placeOf,
  rankOf,
  stateAt,
  statusLabel,
  viewOf,
} from '../src/content/landmark-catalog'
import type { LandmarkStory } from '../src/content/landmark-stories'
import { landmarkCopy, landmarkNotes, landmarkStory } from '../src/content/landmark-copy'
import { landmarks as waterfront } from '../src/content/landmarks'
import { poseOf, preset, presets } from '../src/atlas/landmarks'
import { tiltRange } from '../src/atlas/controls'
import { local } from '../src/atlas/geo'
import { present } from '../src/content/records'
import { shownAs } from './support/commons'

const stories = JSON.parse(readFileSync('src/content/landmark-stories.generated.json', 'utf8')) as Record<string, LandmarkStory>
const rawIndex = readFileSync('src/content/landmark-index.generated.json', 'utf8')
const rawStories = readFileSync('src/content/landmark-stories.generated.json', 'utf8')
const research = JSON.parse(readFileSync('research/datasets/landmarks/landmarks.json', 'utf8'))

// Research's register of checked photographs: the only picture addresses the drawer may use.
const cells = (line: string) => {
  const row: string[] = []
  let cell = '',
    quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') cell += line[i++]
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(cell)
      cell = ''
    } else cell += ch
  }
  return [...row, cell]
}
const csv = (file: string) => {
  const [head, ...rows] = readFileSync(file, 'utf8').trim().split(/\r?\n/).map(cells)
  return new Map(rows.map((r) => [r[head.indexOf('asset_id')], Object.fromEntries(head.map((h, i) => [h, r[i]])) as Record<string, string>]))
}
const register = csv('research/datasets/landmarks/landmarks-media.csv')
const earlier = csv('research/datasets/waterfront-landmarks/waterfront-media.csv')

const haversine = ([lon1, lat1]: number[], [lon2, lat2]: number[]) => {
  const rad = Math.PI / 180
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.sqrt(a))
}

test('all 24 landmarks compile inside Davis Islands, with the counts research gives', () => {
  assert.equal(catalog.length, 24)
  assert.equal(new Set(catalog.map((l) => l.slug)).size, 24)
  assert.deepEqual(catalog.map((l) => l.slug), research.landmarks.map((l: { slug: string }) => l.slug))
  for (const l of catalog) {
    assert.ok(l.point[0] > -82.47 && l.point[0] < -82.44 && l.point[1] > 27.9 && l.point[1] < 27.945, l.slug + ' is off the island')
    const [east, south] = local(l.point)
    assert.ok(Math.abs(east - l.scene.east) < 0.1 && Math.abs(south - l.scene.south) < 0.1, l.slug + ' has the wrong scene point')
    assert.ok(l.name && l.short_label && l.address && l.era_label && l.pin_summary.length > 40, l.slug)
    assert.ok(groups.some((g) => g.id === l.group), l.slug)
  }
  assert.equal(catalog.filter((l) => l.hero_featured).length, 10)
  assert.deepEqual(catalogCounts, { total: 24, hero_featured: 10, standing: 17, transformed: 4, demolished: 3 })
  assert.deepEqual(
    catalog.filter((l) => l.status === 'demolished').map((l) => [l.slug, l.year_built, l.year_demolished]),
    [
      ['davis-islands-coliseum', 1925, 1967],
      ['venetian-apartments', 1925, 1965],
      ['davis-islands-country-club', 1926, 1966],
    ],
  )
  // Every pill but "All" holds at least one landmark, and the lost pill holds exactly the three.
  for (const g of groups) assert.ok(catalog.some((l) => inGroup(l, g.id)), g.id)
  assert.equal(catalog.filter((l) => inGroup(l, 'lost')).length, 3)
})

test('the five waterfront landmarks are the PR #29 records, with their own views', () => {
  const linked = catalog.filter((l) => l.waterfront)
  assert.deepEqual(linked.map((l) => l.waterfront).sort(), waterfront.map((w) => w.id).sort())
  for (const w of waterfront) {
    const l = catalogOfWaterfront(w.id)
    assert.equal(l.waterfront, w.id)
    assert.equal(viewOf(l), preset(w.id))
    // The old short links still open the same landmark, except `marjorie-park`, which is now the
    // canonical slug of the park itself: a slug always wins over an old short id.
    assert.equal(landmarkBySlug(w.id), w.id === 'marjorie-park' ? landmarkBySlug('marjorie-park') : l)
    assert.equal(landmarkBySlug(l.slug), l)
    const story = stories[l.slug]
    assert.deepEqual(story.record?.facts, w.facts)
    assert.deepEqual(story.record?.milestones, w.milestones)
    // Every PR #29 photograph of the landmark is in its strip.
    for (const p of w.media) assert.ok(story.media.some((m) => m.asset_id === p.asset_id), p.asset_id)
  }
  assert.equal(landmarkBySlug('marjorie-park')!.name, 'Marjorie Park')
  assert.equal(presets.length, 5)
  assert.equal(landmarkBySlug('nowhere'), undefined)
  assert.equal(landmarkBySlug(null), undefined)
  assert.equal(exploreHref('davis-islands-coliseum'), '/explore?landmark=davis-islands-coliseum')
  assert.equal(exploreHref('davis-islands-coliseum', 1926), '/explore?landmark=davis-islands-coliseum&year=1926')
})

test('the drawer does not credit the WPA, created in May 1935, with airport work begun in June 1934', () => {
  const told = Object.entries(stories).map(([slug, story]) => [slug, landmarkStory(slug, story)] as const)
  const airport = landmarkStory('peter-o-knight-airport', stories['peter-o-knight-airport'])
  assert.deepEqual(airport.record?.milestones[0], {
    date: 'June 1934',
    year: 1934,
    text: 'Airport construction begins',
  })
  // No landmark's timeline names the WPA at a date before it existed.
  for (const [slug, story] of told)
    for (const m of story.record?.milestones ?? [])
      assert.ok(
        m.year >= 1935 || !/\bWPA\b|Works Progress/.test(m.text),
        `${slug}: ${m.date} · ${m.text}`,
      )
  // Research's story and key facts put the WPA at the June 1934 start. The drawer does not.
  assert.doesNotMatch(
    [...airport.paragraphs, ...airport.highlights].join('\n'),
    /June 1934 as a New Deal Works Progress Administration project|WPA-built municipal airport begun June 1934/,
  )
})

test('the site’s wording still matches research, reads plainly and settles no dispute', () => {
  const index = JSON.parse(rawIndex) as { landmarks: { slug: string; pin_summary: string }[] }
  for (const [slug, copy] of Object.entries(landmarkCopy)) {
    const story = stories[slug]
    assert.ok(story, slug)
    const words = JSON.stringify([
      story.paragraphs,
      story.highlights,
      story.record?.summary,
      story.record?.facts,
      story.record?.milestones,
      story.record?.cautions,
    ])
    // An edit whose research words have changed would silently do nothing.
    for (const [from] of copy.story ?? []) assert.ok(words.includes(JSON.stringify(from).slice(1, -1)), `${slug}: ${from}`)
    const raw = index.landmarks.find((l) => l.slug === slug)!.pin_summary
    for (const [from] of copy.pin ?? []) assert.ok(raw.includes(from), `${slug}: ${from}`)
  }
  for (const l of catalog) {
    const s = landmarkStory(l.slug, stories[l.slug])
    const shown = [l.pin_summary, l.era_label, ...s.paragraphs, ...s.highlights, ...landmarkNotes(l.slug), s.record?.summary ?? '', ...(s.record?.milestones ?? []).map((m) => m.text), ...(s.record?.cautions ?? [])].join('\n')
    assert.doesNotMatch(shown, /—|unsettled|unverified|unconfirmed|not yet found|not yet been found|accounts are (both )?kept/i, l.slug)
    assert.ok(s.paragraphs.length && s.highlights.length >= 3, l.slug)
  }
  // The disputed figures are out of the stories, and both accounts are in View sources.
  const words = (slug: string) => {
    const s = landmarkStory(slug, stories[slug])
    return JSON.stringify([s.paragraphs, s.highlights, s.record?.summary, s.record?.milestones])
  }
  assert.doesNotMatch(words('tampa-general-hospital'), /186|\$1M/)
  assert.match(landmarkNotes('tampa-general-hospital').join(' '), /186.*180.*250/)
  assert.doesNotMatch(words('peter-o-knight-airport'), /until 1946|1936–1937/)
  assert.match(landmarkNotes('tampa-fire-station-17').join(' '), /1958.*April 1959/)
  assert.doesNotMatch(words('davis-islands-country-club'), /city owned|took possession/)
  assert.match(landmarkNotes('davis-islands-country-club').join(' '), /Kite-Powell.*never took possession/)
})

test('every other landmark has a computed view centred on it, that fits a desktop and a phone', () => {
  for (const l of catalog.filter((x) => !x.waterfront)) {
    const v = viewOf(l)
    const [x, z] = local(l.point)
    assert.ok(Math.hypot(x - v.at[0], z - v.at[1]) < 2, l.slug)
    assert.ok(v.span >= 200 && v.span <= 1000, l.slug)
    for (const [w, h] of [[1051, 815], [390, 500]]) {
      const pose = poseOf(v, w, h)
      assert.ok(pose.tilt > tiltRange[0] && pose.tilt < tiltRange[1], l.slug)
      assert.ok(pose.zoom > 0.45 && pose.zoom < 64, l.slug)
    }
  }
})

test('nearby places are the three closest landmarks by great-circle distance', () => {
  for (const l of catalog) {
    assert.equal(l.nearest.length, 3, l.slug)
    const expected = catalog
      .filter((o) => o !== l)
      .map((o) => ({ slug: o.slug, d: haversine(l.point, o.point) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 3)
    assert.deepEqual(l.nearest.map((n) => n.slug), expected.map((e) => e.slug), l.slug)
    l.nearest.forEach((n, i) => {
      assert.ok(Math.abs(n.distance_m - expected[i].d) <= 1, l.slug + ' → ' + n.slug)
      assert.ok(Math.abs(n.distance_mi - n.distance_m / 1609.344) < 0.01)
      assert.equal(n.status, landmarkBySlug(n.slug)!.status)
    })
    assert.ok(!l.nearest.some((n) => n.slug === l.slug))
  }
})

// The photographer, and for the courtyard the license, that the Commons page of each gives.
const credited: Record<string, string> = {
  'ast-9517': 'Ebyabe / Wikimedia Commons (CC BY 2.5).',
  'ast-9310': 'DanTD / Wikimedia Commons (CC BY-SA 4.0).',
}
test('zero missing credit lines or record links, and every picture is a verified address', () => {
  const allowedHosts = /^(digitalcollections\.hcplc\.org|upload\.wikimedia\.org|thumb\.wikimedia\.org|digitalcommons\.usf\.edu|commons\.wikimedia\.org)$/
  const seen = new Set<string>()
  for (const l of catalog) {
    const story = stories[l.slug]
    assert.ok(story, l.slug + ' has no story')
    assert.ok(story.paragraphs.length && story.highlights.length >= 3, l.slug)
    assert.equal(story.media.length, l.media_count, l.slug)
    assert.deepEqual(story.media.map((m) => m.sort), story.media.map((m) => m.sort).sort(), l.slug + ' is not in date order')
    for (const m of story.media) {
      seen.add(m.asset_id)
      assert.ok(m.credit_line.length > 12, m.asset_id + ' has no credit line')
      assert.match(m.source_url, /^https:\/\//, m.asset_id + ' has no record link')
      assert.match(new URL(m.image_url).hostname, allowedHosts, m.asset_id)
      const row = register.get(m.asset_id)
      if (row) {
        // The picture and the record are research's verified addresses, to the letter. A Wikimedia original is
        // shown as a cut of that same file. The Yacht Club's is 1,200 wide, so 960 is the widest that is not the original.
        assert.equal(m.image_url, shownAs(row.image_url, m.asset_id === 'ast-9316' ? 960 : 1280), m.asset_id)
        assert.equal(m.source_url, row.source_url, m.asset_id)
        // Research credits two to a "contributor". They are shown under the photographer's name.
        assert.equal(m.credit_line, credited[m.asset_id] ?? row.credit_line, m.asset_id)
        assert.doesNotMatch(m.creator, /contributor/i, m.asset_id)
        // The smaller rendition is of the same library item, at a smaller width.
        const item = row.image_url.match(/p15391coll1:(\d+)\/full\/1200,/)?.[1]
        assert.equal(m.thumb_url, item ? `https://digitalcollections.hcplc.org/iiif/2/p15391coll1:${item}/full/480,/0/default.jpg` : shownAs(row.image_url, 500), m.asset_id)
      } else if (m.batch !== 'archive') assert.ok(earlier.get(m.asset_id), m.asset_id + ' is in neither register')
      if (m.licence.name.startsWith('CC')) assert.match(m.licence.href, /^https:\/\/creativecommons\.org\/licenses\//)
    }
    if (l.cover) assert.ok(story.media.some((m) => m.asset_id === l.cover!.asset_id), l.slug)
    else assert.equal(story.media.length, 0, l.slug)
  }
  for (const id of register.keys()) assert.ok(seen.has(id), id + ' is not shown')
  const courtyard = stories['spanish-apartments'].media.find((m) => m.asset_id === 'ast-9517')!
  assert.deepEqual([courtyard.date, courtyard.year, courtyard.sort], ['29 October 2006', 2006, '2006-10-29'])
  assert.equal(landmarkBySlug('spanish-apartments')!.cover!.year, 2006)
  assert.deepEqual([courtyard.creator, courtyard.rights_status, courtyard.licence], ['Ebyabe', 'cc_by', { name: 'CC BY 2.5', href: 'https://creativecommons.org/licenses/by/2.5/' }])
  // The panels have the corrected dates too, with what the library says where that differs.
  for (const [slug, id, date, year] of [
    ['davis-islands-bridges', 'ast-9524', '27 November 1926', 1926],
    ['dp-davis-administration-building', 'ast-9522', '1 April 1926', 1926],
    ['palmerin-hotel', 'ast-9515', '16 November 1926', 1926],
    ['davis-islands-bridges', 'ast-13111', 'About 1966', 1966],
    ['davis-islands-coliseum', 'ast-13652', 'Before June 1965', 1965],
    ['davis-islands-country-club', 'ast-13117', '1960s', 1964],
    ['hotel-mirasol', 'ast-13693', '1960s', 1962],
    ['davis-islands-coliseum', 'ast-0058', '1960s', 1960],
  ] as const) {
    const m = stories[slug].media.find((p) => p.asset_id === id)!
    assert.deepEqual([m.date, m.year, !!m.date_note], [date, year, m.batch === 'archive'], id)
  }
  // Research calls the one newsreel photograph's day a year, and has the year wrong.
  const office = landmarkStory('dp-davis-administration-building', stories['dp-davis-administration-building']).highlights.join(' ')
  assert.ok(office.includes('newsreel crew in front of it on April 1, 1926') && !office.includes('1925 promotional'))
  // Both lead their landmark. A card on the home page, as Tampa General has, prints only its cover's credit line.
  for (const [slug, id] of [['spanish-apartments', 'ast-9517'], ['tampa-general-hospital', 'ast-9310']]) {
    const { cover } = landmarkBySlug(slug)!
    assert.deepEqual([cover?.asset_id, cover?.credit_line], [id, credited[id]])
  }
  for (const id of earlier.keys()) assert.ok(seen.has(id), id + ' of 93xx is not shown')
  // Where the two batches disagree about a picture's rights, the stricter reading is published.
  for (const id of ['ast-9318', 'ast-9319', 'ast-9320', 'ast-9321'])
    for (const l of catalog) for (const m of stories[l.slug].media.filter((p) => p.asset_id === id)) assert.equal(m.rights_status, 'credited_link', id)
  // No other address of any kind is in the compiled records but pictures, records, licences and sources.
  const allowed = new Set(
    Object.values(stories).flatMap((s) => [
      ...s.media.flatMap((m) => [m.image_url, m.thumb_url, m.source_url, m.licence.href]),
      ...s.sources.flatMap((x) => x.url ?? []),
    ]),
  )
  for (const url of [...rawIndex, ...rawStories].join('').match(/https?:\/\/[^"\\\s]+/g) ?? []) assert.ok(allowed.has(url), url + ' is not a verified address')
})

test('zero private or working fields leave research', () => {
  for (const raw of [rawIndex, rawStories]) {
    assert.doesNotMatch(raw, /"(cross_ref_ids|claim_ids|source_ids|notes|verification|parcel_id|folio|owner|phone|email|mailing_address)"/)
    assert.doesNotMatch(raw, /\b(per|org|clm|cfl)-\d{4}\b/)
    assert.doesNotMatch(raw, /AIza[\w-]{20,}|[?&](key|token|signature)=|\.r2\.dev|cloudflarestorage/)
    assert.doesNotMatch(raw, /@[a-z0-9-]+\.[a-z]{2,}/i)
  }
  for (const l of catalog) for (const b of l.buildings) assert.match(b, /^bld-\d{4}$/)
})

test('the year slider: built, standing and lost, with inclusive starts and exclusive ends', () => {
  const at = (slug: string, year: number) => stateAt(landmarkBySlug(slug)!, year)
  assert.equal(at('davis-islands-coliseum', 1921), 'unbuilt')
  assert.equal(at('davis-islands-coliseum', 1926), 'standing')
  assert.equal(at('davis-islands-coliseum', 1966), 'standing')
  assert.equal(at('davis-islands-coliseum', 1967), 'lost')
  assert.equal(at('davis-islands-coliseum', present), 'lost')
  assert.equal(at('venetian-apartments', 1964), 'standing')
  assert.equal(at('venetian-apartments', 1965), 'lost')
  assert.equal(at('davis-islands-country-club', 1926), 'standing')
  assert.equal(at('davis-islands-country-club', 1925), 'unbuilt')
  assert.equal(at('davis-islands-country-club', 1966), 'lost')
  assert.equal(at('tampa-general-hospital', 1926), 'unbuilt')
  assert.equal(at('tampa-general-hospital', 1927), 'standing')
  // No opening date has been found for the playground: it is shown today and in no earlier year.
  assert.equal(at('davis-islands-park-playground', 1952), 'unbuilt')
  assert.equal(at('davis-islands-park-playground', present), 'standing')
  assert.equal(statusLabel(landmarkBySlug('davis-islands-coliseum')!), 'Lost · Demolished 1967')
  assert.equal(statusLabel(landmarkBySlug('palmerin-hotel')!), 'Transformed')
  assert.equal(statusLabel(landmarkBySlug('merry-makers-club')!), 'Standing')
})

test('search, label ranks and place records', () => {
  assert.deepEqual(catalog.filter((l) => matches(l, 'coliseum')).map((l) => l.slug), ['davis-islands-coliseum'])
  assert.ok(catalog.filter((l) => matches(l, 'danube')).some((l) => l.slug === 'merry-makers-club'))
  assert.equal(catalog.filter((l) => matches(l, '')).length, 24)
  assert.equal(catalog.filter((l) => rankOf(l) === 1).length, 5)
  assert.equal(placeOf(landmarkBySlug('roy-jenkins-pool')!)?.id, 'P001')
  assert.equal(placeOf(landmarkBySlug('peter-o-knight-airport')!)?.id, 'P003')
  assert.equal(placeOf(landmarkBySlug('the-village-east-davis-blvd')!)?.id, 'P002')
  assert.equal(placeOf(landmarkBySlug('merry-makers-club')!), undefined)
})
