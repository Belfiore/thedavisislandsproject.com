// Wikimedia Commons cuts a photograph only at sizes of its own, and rounds what is asked for up to the next.
// When that is no smaller than the photograph it sends the untouched original, from a server that turns
// requests away, and an original can be a camera's full file. So a page asks only for a size below the
// photograph's own, which data/wikimedia-sizes.json holds for each file by its name. An address that
// already names a cut, as research verified it, is left as it is.
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'

const sizes = JSON.parse(readFileSync(new URL('../data/wikimedia-sizes.json', import.meta.url), 'utf8'))
/** What a page asks for, and the size that is sent. */
export const cuts = [[250, 250], [330, 330], [480, 500], [800, 960], [1200, 1280]]
const asked = /^(https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^/?]+))\?width=\d+$/
const original = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f]\/[0-9a-f]{2})\/([^/?]+)(?:\?.*)?$/

/** The name of a Commons photograph, which all its addresses share, or nothing for a picture from elsewhere. */
export function fileOf(url) {
  const name = url.match(/^https:\/\/(?:commons\.wikimedia\.org\/wiki\/Special:FilePath|(?:upload|thumb)\.wikimedia\.org\/wikipedia\/commons(?:\/thumb)?\/[0-9a-f]\/[0-9a-f]{2})\/([^/?]+)/)?.[1]
  return name && decodeURIComponent(name).replaceAll('_', ' ')
}

/** The address of a Commons photograph no wider than `want` allows, and never its original. Any other address is returned as it came. */
export function cut(url, want) {
  const [, page, named] = url.match(asked) ?? []
  const [, folder, stored] = url.match(original) ?? []
  const name = named ?? stored
  if (!name) return url
  const file = fileOf(url)
  assert.ok(sizes[file], file + ' has no size in data/wikimedia-sizes.json')
  const fit = cuts.filter(([ask, sent]) => ask <= want && sent < sizes[file][0]).at(-1)
  assert.ok(fit, file + ' is smaller than any size Wikimedia cuts')
  return page ? `${page}?width=${fit[0]}` : `https://thumb.wikimedia.org/wikipedia/commons/thumb/${folder}/${name}/${fit[1]}px-${name}`
}
