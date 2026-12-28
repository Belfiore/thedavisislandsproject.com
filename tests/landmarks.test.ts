import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { framing, framingOf, garages, hangars, landmark, landmarkOfBuilding, landmarkOfWay, landmarks, mainComplex, runways, wings } from '../src/content/landmarks'
import { islandBuildings } from '../src/content/island'
import { flightTime, poseOf, preset, presets } from '../src/atlas/landmarks'
import { tiltRange } from '../src/atlas/controls'
import { local } from '../src/atlas/geo'
import { shownAs } from './support/commons'

// Research's own register of what it checked: the only addresses the site may use.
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
const [head, ...lines] = readFileSync('research/datasets/waterfront-landmarks/waterfront-media.csv', 'utf8').trim().split(/\r?\n/).map(cells)
const register = new Map(lines.map((r) => [r[0], Object.fromEntries(head.map((h, i) => [h, r[i]])) as Record<string, string>]))
const photos = [...landmarks, ...framing].flatMap((l) => l.media)
const raw = readFileSync('src/content/landmarks.generated.json', 'utf8')

test('the five landmarks are compiled, each with facts, dates, cautions, sources and a point on the island', () => {
  assert.deepEqual(
    landmarks.map((l) => l.id),
    ['tgh', 'marjorie-park', 'yacht-club', 'seaplane-basin', 'airport'],
  )
  for (const l of landmarks) {
    assert.ok(l.name && l.short.length <= 22 && l.address && l.summary.length > 60, l.id)
    assert.ok(l.facts.length >= 4 && l.cautions.length >= 1 && l.sources.length >= 3 && l.media.length >= 1, l.id)
    assert.ok(l.point[0] > -82.47 && l.point[0] < -82.44 && l.point[1] > 27.9 && l.point[1] < 27.945, l.id)
    for (const s of l.sources) if (s.url) assert.match(s.url, /^https:\/\//, s.id)
    // Research's working references stay behind the boundary.
    assert.doesNotMatch(JSON.stringify([l.summary, l.facts, l.cautions, l.milestones]), /\b(org|clm|cfl|src|plc)-\d{4}\b|A93\d\d/, l.id)
    assert.equal(landmark(l.id), l)
    for (const f of framingOf(l)) assert.ok(f.summary && f.media.length, f.id)
  }
  assert.equal(landmark('nowhere'), undefined)
  assert.deepEqual(framing.map((f) => f.id).sort(), ['garden-club', 'pool', 'seawall', 'tennis'])
})

test('zero unverified addresses: every photograph is a row research checked, shown from that row', () => {
  assert.equal(register.size, 27)
  assert.equal(photos.length, 27)
  assert.equal(new Set(photos.map((p) => p.asset_id)).size, 27)
  for (const p of photos) {
    const row = register.get(p.asset_id)
    assert.ok(row, p.asset_id + ' is not in the register')
    assert.equal(row.http_status, '200', p.asset_id)
    assert.equal(p.verified_on, row.verified_on, p.asset_id)
    // The link is the verified record page, to the letter.
    assert.equal(p.href, row.page_url, p.asset_id)
    if (p.preview === 'verified') {
      // The picture is the verified picture address, to the letter, or a cut of that same Wikimedia file.
      // The Yacht Club's is 1,200 wide, so 960 is the widest cut that is not the original.
      assert.equal(p.image, shownAs(row.image_url, p.asset_id === 'ast-9316' ? 960 : 1280), p.asset_id)
      assert.match(new URL(p.image).pathname, /\.(jpe?g|png|webp)$/i, p.asset_id)
    } else {
      // The verified address is the library's record of one item. The picture is the library's own
      // rendition of that item and of no other: nothing in it comes from outside the verified row.
      const item = row.page_url.match(/^https:\/\/digitalcollections\.hcplc\.org\/digital\/collection\/p15391coll1\/id\/(\d+)$/)?.[1]
      assert.ok(item, p.asset_id + ' is not a library record')
      assert.equal(row.image_url, row.page_url, p.asset_id)
      assert.equal(p.image, `https://digitalcollections.hcplc.org/iiif/2/p15391coll1:${item}/full/480,/0/default.jpg`, p.asset_id)
    }
    assert.ok(p.credit.length > 12 && p.licence.name, p.asset_id + ' has no credit or licence')
    if (p.licence.name !== 'Public domain') assert.match(p.licence.href, /^https:\/\/creativecommons\.org\/licenses\//, p.asset_id)
    assert.ok(p.year >= 1925 && p.year <= 2026 && p.date.endsWith(String(p.year)), p.asset_id)
  }
  // No other address of any kind is in the compiled record but the cited sources.
  const allowed = new Set([...photos.flatMap((p) => [p.href, p.image, p.licence.href]), ...landmarks.flatMap((l) => l.sources.flatMap((s) => s.url ?? []))])
  for (const url of raw.match(/https?:\/\/[^"\\\s]+/g) ?? []) assert.ok(allowed.has(url), url + ' is not a verified address')
  assert.doesNotMatch(raw, /http:\/\/|AIza[\w-]{20,}|[?&](key|token|signature)=|\.r2\.dev|cloudflarestorage/)
  // Each card's strip runs oldest first.
  for (const l of [...landmarks, ...framing]) assert.deepEqual(l.media.map((p) => p.sort), l.media.map((p) => p.sort).sort(), l.id)
})

test('no archival picture is copied: nothing in public/ or in Git is one of these photographs', () => {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]))
  const picture = /\.(jpe?g|png|webp|gif|avif|tiff?|heic|jp2|bmp)$/i
  const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' }).split('\n').filter(Boolean)
  // What a copy would be called: its asset id, its library item, or the file name at its repository.
  const names = photos.flatMap((p) => [p.asset_id, decodeURIComponent(new URL(p.image).pathname.split('/').pop()!).replace(/^\d+px-|\.\w+$/g, ''), 'p15391coll1'])
  assert.ok(names.includes('Tampageneral'), 'a cut hides the name of its file')
  const stems = names.filter((n) => n !== 'default' && n !== 'preview').map((n) => n.toLowerCase())
  for (const file of [...walk('public'), ...tracked.filter((f) => picture.test(f) && !f.startsWith('research/'))]) {
    for (const stem of stems) assert.ok(!file.toLowerCase().includes(stem), `${file} looks like a copy of ${stem}`)
    assert.doesNotMatch(file, /waterfront|landmark|burgert|hcplc|wikimedia|iiif/i, file + ' looks like a stored archive picture')
  }
  // Every picture is served by its repository, never by this site.
  for (const p of photos) {
    assert.doesNotMatch(p.image, /^\/|davisislandsproject\.com|localhost/, p.asset_id)
    assert.match(new URL(p.image).hostname, /^(digitalcollections\.hcplc\.org|thumb\.wikimedia\.org|digitalcommons\.usf\.edu)$/, p.asset_id)
  }
})

test('the facts on the cards are the measured and published figures, and nothing is claimed for the unfinished tower', () => {
  const text = (id: string) => JSON.stringify(landmark(id))
  const measured = (id: string) => islandBuildings.find((b) => b.id === id)!
  // Every measured building named on a card is in the scene, at the height the card states.
  for (const l of landmarks)
    for (const b of l.scene.buildings) {
      const m = measured(b.id)
      assert.ok(m, b.id + ' is not a measured building')
      assert.equal(m.height.value, b.median, b.id)
      assert.equal(m.height.top, b.top, b.id)
      assert.equal(landmarkOfBuilding(b.id), l)
    }
  assert.equal(mainComplex.id, 'city-392785')
  assert.deepEqual([mainComplex.eave, mainComplex.top], [5.28, 42.31])
  assert.equal(garages.size, 3)
  assert.equal(hangars.size, 10)
  assert.ok(!hangars.has('city-318208'), 'the terminal is not a hangar')
  assert.match(text('tgh'), /13 storeys \(plaza \+ 12 floors\)/)
  assert.match(text('tgh'), /topped out April 2026, opening planned for 2028/)
  // The tower has no surveyed height, and the card gives none.
  const tower = landmark('tgh')!.facts.find(([label]) => label === 'Taneja Tower')![1]
  assert.doesNotMatch(tower, /\d\s?m\b|metres|feet tall|\bft tall/)
  // The map draws it from its number of floors since December 2026, and the card says that its height is estimated.
  assert.match(landmark('tgh')!.cautions.join(' '), /no finished height is published.*estimated height/)
  assert.match(text('marjorie-park'), /32 monthly slips/)
  assert.match(text('airport'), /3,583 × 100 ft/)
  assert.match(text('airport'), /2,687 × 75 ft/)
  assert.match(text('airport'), /179 ft \(4\) and 180 ft \(22\)/)
  assert.match(text('airport'), /203 ft \(18\) and 201 ft \(36\)/)
  assert.match(text('airport'), /seven WPA murals were saved/)
  assert.deepEqual(runways.map((r) => [r.way, r.designator, r.length_ft, r.width_ft]), [[477368743, '4/22', 3583, 100], [477368744, '18/36', 2687, 75]])
  assert.match(text('seaplane-basin'), /two lanes/)
  assert.match(text('yacht-club'), /1933/)
  // The six mapped wings, each at a level inside the measured range of the complex.
  assert.deepEqual(wings.map((w) => w.way).sort(), [948831487, 948831489, 948831490, 948831491, 948831494, 948831496])
  for (const w of wings) {
    assert.ok(w.level >= mainComplex.eave && (w.crown ?? w.level) <= mainComplex.top && w.ring.length >= 6 && w.basis, w.name)
    assert.equal(landmarkOfWay(w.way)?.id, 'tgh')
  }
  assert.equal(Math.max(...wings.map((w) => w.crown ?? w.level)), mainComplex.top)
})

test('every landmark has one view to fly to, named as its record is, that holds the place on a desktop and on a phone', () => {
  assert.deepEqual(presets.map((p) => p.id), landmarks.map((l) => l.id))
  for (const p of presets) {
    const l = landmark(p.id)!
    assert.equal(p.label, l.short)
    assert.equal(p.place, l.place)
    assert.equal(preset(p.id), p)
    // The view is centred on the place: the record's own point lies well inside the ground it holds.
    const [x, z] = local(l.point)
    assert.ok(Math.hypot(x - p.at[0], z - p.at[1]) < p.span * 0.45, `${p.id} is ${Math.hypot(x - p.at[0], z - p.at[1]).toFixed(0)} m from the middle of its view`)
    for (const [w, h] of [[1051, 815], [390, 500]]) {
      const pose = poseOf(p, w, h)
      assert.deepEqual([pose.x, pose.z, pose.y], [...p.at, 0])
      // The span fits the shorter side, at a tilt the map allows.
      assert.ok(Math.abs(Math.min(2400, (2400 * w) / h) / pose.zoom - p.span) < 1e-9)
      assert.ok(pose.tilt > tiltRange[0] && pose.tilt < tiltRange[1])
      assert.ok(pose.zoom > 0.45 && pose.zoom < 64)
    }
    assert.ok(poseOf(p, 390, 500).zoom < poseOf(p, 1051, 815).zoom)
  }
  assert.equal(preset('nowhere'), undefined)
  assert.equal(preset(null), undefined)
  assert.ok(flightTime >= 900 && flightTime <= 2500)
})

test('what frames a landmark opens it from the map, and the pool keeps its own record', () => {
  const tennis = framing.find((f) => f.id === 'tennis')!
  assert.equal(tennis.scene.areas!.length, 8)
  for (const court of tennis.scene.areas!) assert.equal(landmarkOfWay(court)?.id, 'marjorie-park')
  for (const b of [...tennis.scene.buildings!, ...framing.find((f) => f.id === 'garden-club')!.scene.buildings!]) assert.equal(landmarkOfWay(b.way)?.id, 'marjorie-park')
  for (const basin of framing.find((f) => f.id === 'pool')!.scene.areas!) assert.equal(landmarkOfWay(basin), undefined)
  for (const r of runways) assert.equal(landmarkOfWay(r.way)?.id, 'airport')
})
