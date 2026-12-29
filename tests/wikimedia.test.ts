// Every page shows its photographs from Wikimedia Commons at sizes that it cuts, never the untouched original.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
// @ts-expect-error: a plain ES module without types
import { cut, cuts } from '../scripts/wikimedia.mjs'
import { sourceSet } from '../src/components/viewer/source-set'

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
const sizes: Record<string, [number, number]> = read('data/wikimedia-sizes.json')
const named = (part: string) => decodeURIComponent(part).replaceAll('_', ' ')
/** Every address in a file that Wikimedia serves a picture from. */
const addresses = (file: string) => readFileSync(file, 'utf8').match(/https:\/\/(?:commons\.wikimedia\.org\/wiki\/Special:FilePath|(?:upload|thumb)\.wikimedia\.org)\/[^"\\ ]+/g) ?? []

test('no page asks Wikimedia for the untouched original of a photograph', () => {
  const faults = new Set<string>()
  let seen = 0
  const pages = readdirSync('src/content', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json'))
  for (const page of ['photo-archive.generated.json', 'landmark-stories.generated.json', 'creation.generated.json', 'dp-davis-houses-compiled.json']) assert.ok(pages.includes(page), page)
  for (const page of pages)
    for (const url of addresses('src/content/' + page)) {
      seen++
      const asked = /FilePath\/([^?]+)(?:\?width=(\d+))?$/.exec(url)
      if (!asked) {
        const [, name, px] = /\/commons\/thumb\/.+\/([^/]+)\/(\d+)px-[^/]+$/.exec(url) ?? []
        if (!name) faults.add(`${page}: ${url} is the original`)
        // Research gave some cuts as they are, and not all of those files have been measured.
        else if (sizes[named(name)]?.[0] <= Number(px)) faults.add(`${page}: ${url} is as wide as the original`)
        continue
      }
      // It rounds up to the next of its own sizes.
      const sent = [250, 330, 500, 960, 1280].find((c) => c >= Number(asked[2] ?? Infinity)) ?? Infinity
      const own = sizes[named(asked[1])]?.[0]
      if (!own || sent >= own) faults.add(`${page}: ${named(asked[1])} is ${own ?? 'of unknown size'}, and ${asked[2]} would be sent as ${sent}`)
    }
  assert.ok(seen > 120, seen + ' addresses')
  assert.deepEqual([...faults], [])
})

test('a photograph is cut below its own size, and other addresses are left alone', () => {
  const page = 'https://commons.wikimedia.org/wiki/Special:FilePath/',
    stored = 'https://upload.wikimedia.org/wikipedia/commons/'
  // 720 wide: the next size down is 500, which is asked for as 480.
  assert.equal(cut(page + 'Palace_of_Florence_Apartments_1.jpg?width=1200', 1200), page + 'Palace_of_Florence_Apartments_1.jpg?width=480')
  // 1096 wide, and a full camera file.
  assert.equal(cut(page + 'Davis_Island_D_P_Davis_Residence.png?width=1200', 1200), page + 'Davis_Island_D_P_Davis_Residence.png?width=800')
  assert.equal(cut(page + 'Tampageneral.JPG?width=1200', 1200), page + 'Tampageneral.JPG?width=1200')
  // An original becomes a cut of the same file, its name as it was written.
  const yacht = '8/87/Davis_Island_Yacht_Club_in_Tampa%2C_Florida_-_Eric_Statzer.jpg'
  assert.equal(cut(stored + yacht, 1200), `https://thumb.wikimedia.org/wikipedia/commons/thumb/${yacht}/960px-${yacht.slice(5)}`)
  assert.equal(cut(stored + yacht, 480), `https://thumb.wikimedia.org/wikipedia/commons/thumb/${yacht}/500px-${yacht.slice(5)}`)
  // Research's address for a house carries a query, which is not part of the file.
  assert.equal(cut(stored + yacht + '?utm_content=thumbnail_unscaled', 1200), cut(stored + yacht, 1200))
  for (const other of ['https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/A.jpg/1280px-A.jpg', 'https://digitalcommons.usf.edu/gandy_street/2943/preview.jpg']) assert.equal(cut(other, 480), other)
  // Each is offered to the browser at the width that is sent, not the one that was asked for.
  for (const [ask, sent] of cuts) assert.equal(sourceSet('small', `${page}A.jpg?width=${ask}`), `small 480w, ${page}A.jpg?width=${ask} ${sent}w`)
  const [thumb, whole] = [480, 1200].map((want) => cut(stored + yacht, want))
  assert.equal(sourceSet(thumb, whole), `${thumb} 500w, ${whole} 960w`)
  assert.equal(sourceSet(whole, whole), undefined)
  assert.throws(() => cut(page + 'Nobody_measured_this.jpg?width=1200', 1200), /has no size/)
})
