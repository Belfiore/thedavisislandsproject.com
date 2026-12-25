// What was drawn by hand, for the compile steps. Three files hold the first of it (grounds-by-hand-2026.json,
// roofs-by-hand-2026.json, looks-by-hand-2026.json). Every place finished since has a file of its own in
// data/scene/places/, with up to three parts in the same formats: `grounds`, `roofs` and `looks`. They are read
// as one here. A place may also put right a tree of the street survey (`surveyed`, scripts/compile-streetscape.mjs) and the far shores (`far`, scripts/compile-far.mjs). No two may speak of the same building in the same part: neither would then be the one that counts.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'

export const parts = ['grounds', 'roofs', 'looks']
/** One of the three `parts`, with the places' own laid over it. Nothing where no file has any. */
export function byHand(part, folder = 'data/scene/') {
  assert.ok(parts.includes(part), `no such part: ${part}`)
  const read = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined)
  const all = read(folder + part + '-by-hand-2026.json') ?? {}
  const places = existsSync(folder + 'places') ? readdirSync(folder + 'places').filter((f) => f.endsWith('.json')).sort() : []
  let any = Object.keys(all).length > 0
  for (const file of places) {
    const place = read(folder + 'places/' + file)
    assert.equal(place.period, 'present', `${file} is of the present day`)
    assert.ok(place.name && place.note && place.sources, `${file} says what it is, how it was made and from what`)
    for (const key of Object.keys(place)) assert.ok(['period', 'built', 'name', 'note', 'sources', 'surveyed', 'far', ...parts].includes(key), `${file}: unknown part ${key}`)
    if (!place[part]) continue
    any = true
    all.sources = { ...place.sources, ...all.sources }
    for (const [key, value] of Object.entries(place[part])) {
      if (Array.isArray(value)) all[key] = [...(all[key] ?? []), ...value]
      else {
        assert.equal(key, 'buildings', `${file}: ${part}.${key} is neither a list nor the buildings`)
        all.buildings ??= {}
        for (const [id, one] of Object.entries(value)) {
          assert.ok(!(id in all.buildings), `${file}: ${id} already has ${part} drawn by hand`)
          all.buildings[id] = one
        }
      }
    }
  }
  return any ? all : undefined
}
