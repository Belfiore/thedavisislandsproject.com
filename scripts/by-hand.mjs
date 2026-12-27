// What was drawn by hand, for the compile steps. Three files hold the first of it (grounds-by-hand-2026.json,
// roofs-by-hand-2026.json, looks-by-hand-2026.json). Every place finished since has a file of its own in
// data/scene/places/, with up to three parts in the same formats: `grounds`, `roofs` and `looks`. They are read
// as one here. A place may also put right a tree of the street survey (`surveyed`, scripts/compile-streetscape.mjs) and the far shores (`far`, scripts/compile-far.mjs). No two may speak of the same building in the same part: neither would then be the one that counts.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'

export const parts = ['grounds', 'roofs', 'looks']
const read = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined)
/** Every source that a row names is one its file describes: a row of its own, or one value of a look. */
function sourced(value, sources, file, at = '') {
  if (!value || typeof value !== 'object') return
  const own = value.id ?? at
  for (const name of [value.source ?? []].flat()) assert.ok(sources[name], `${file}: ${own} names the source ${name}, which the file does not list`)
  for (const [key, one] of Object.entries(value)) sourced(one, sources, file, Array.isArray(value) ? own : key)
}
/** The files of the places, each read and looked over once. */
function places(folder) {
  const names = existsSync(folder + 'places') ? readdirSync(folder + 'places').filter((f) => f.endsWith('.json')).sort() : []
  return names.map((file) => {
    const place = read(folder + 'places/' + file)
    assert.equal(place.period, 'present', `${file} is of the present day`)
    assert.ok(place.name && place.note && place.sources, `${file} says what it is, how it was made and from what`)
    for (const key of Object.keys(place)) assert.ok(['period', 'built', 'name', 'note', 'sources', 'surveyed', 'far', ...parts].includes(key), `${file}: unknown part ${key}`)
    const { sources, ...rest } = place
    sourced(rest, sources, file)
    return [file, place]
  })
}
/** What any place puts right about a tree of the street survey, each row with the number its source has in the research catalog. */
export const surveyed = (folder = 'data/scene/') =>
  places(folder).flatMap(([file, place]) =>
    (place.surveyed ?? []).map((row) => {
      assert.ok(row.id && row.why && row.source && row.date && row.confidence, `${file}: ${row.id} says from what, when, how sure and why`)
      assert.match(place.sources[row.source].research ?? '', /^src-\d+$/, `${file}: ${row.source} has no number in the research catalog`)
      return { ...row, research: place.sources[row.source].research }
    }),
  )
/** One of the three `parts`, with the places' own laid over it. Nothing where no file has any. */
export function byHand(part, folder = 'data/scene/') {
  assert.ok(parts.includes(part), `no such part: ${part}`)
  const first = part + '-by-hand-2026.json'
  const all = read(folder + first) ?? {}
  if (all.sources) sourced({ ...all, sources: undefined }, all.sources, first)
  let any = Object.keys(all).length > 0
  for (const [file, place] of places(folder)) {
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
