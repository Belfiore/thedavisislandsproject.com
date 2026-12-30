// The shared photo viewer's geometry and its full-resolution rule, without a browser.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CLICK_SCALE,
  IDENTITY,
  MAX_SCALE,
  bounds,
  clampView,
  fit,
  followPan,
  pointAt,
  wheelFactor,
  zoomAround,
  type Base,
  type Size,
  type View,
} from '../src/components/viewer/zoom-math'
import { fullResolution, libraryScan } from '../src/components/viewer/full-resolution'

const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`)

/** The stage rectangle a view puts the picture in. */
const drawn = (view: View, base: Base) => ({
  left: base.left + view.x,
  top: base.top + view.y,
  right: base.left + view.x + view.s * base.w,
  bottom: base.top + view.y + view.s * base.h,
})
/** True when the picture covers the stage on each axis where it is larger, and is centred otherwise. */
function noGap(view: View, base: Base, stage: Size) {
  const r = drawn(view, base)
  const w = view.s * base.w
  const h = view.s * base.h
  if (w >= stage.w) assert.ok(r.left <= 1e-6 && r.right >= stage.w - 1e-6, 'a gap at the side')
  else near(r.left, (stage.w - w) / 2)
  if (h >= stage.h) assert.ok(r.top <= 1e-6 && r.bottom >= stage.h - 1e-6, 'a gap at the top or bottom')
  else near(r.top, (stage.h - h) / 2)
}

test('fit keeps the whole picture inside the stage, centred, at the largest size', () => {
  // A tall page, like the February 1925 Suniland advertisement, in a short wide stage.
  const tall = fit({ w: 600, h: 1400 }, { w: 1000, h: 500 })
  near(tall.h, 500)
  near(tall.w, (600 * 500) / 1400)
  near(tall.top, 0)
  near(tall.left, (1000 - tall.w) / 2)
  assert.ok(tall.top + tall.h <= 500 + 1e-9, 'the bottom of the page is cut off')
  // A wide panorama in a tall stage.
  const wide = fit({ w: 3000, h: 800 }, { w: 390, h: 600 })
  near(wide.w, 390)
  near(wide.top, (600 - wide.h) / 2)
  // A small preview is enlarged to fill the stage rather than left tiny.
  const small = fit({ w: 200, h: 100 }, { w: 800, h: 800 })
  near(small.w, 800)
  assert.deepEqual(fit({ w: 0, h: 10 }, { w: 10, h: 10 }), { left: 0, top: 0, w: 0, h: 0 })
})

test('zoomAround keeps the clicked point under the pointer', () => {
  const stage = { w: 1200, h: 700 }
  const base = fit({ w: 1600, h: 1000 }, stage)
  const px = 700
  const py = 300
  const before = pointAt(IDENTITY, base, px, py)
  const view = zoomAround(IDENTITY, base, stage, CLICK_SCALE, px, py)
  near(view.s, CLICK_SCALE)
  const after = pointAt(view, base, px, py)
  near(after.u, before.u)
  near(after.v, before.v)
  noGap(view, base, stage)
  // From a zoomed view, zooming further around another point keeps that point too.
  const again = zoomAround(view, base, stage, 3.5, 500, 420)
  const p0 = pointAt(view, base, 500, 420)
  const p1 = pointAt(again, base, 500, 420)
  near(p0.u, p1.u)
  near(p0.v, p1.v)
})

test('zooming near an edge is clamped so no gap opens', () => {
  const stage = { w: 1200, h: 700 }
  const base = fit({ w: 1600, h: 1000 }, stage)
  // A click on the picture's top-left corner: that corner stays at the stage corner, not inside it.
  const view = zoomAround(IDENTITY, base, stage, CLICK_SCALE, base.left + 2, 2)
  noGap(view, base, stage)
  const r = drawn(view, base)
  assert.ok(r.left <= 0 && r.top <= 0)
})

test('the scale stays between 1x and 4x, and 1x is always the fitted picture', () => {
  const stage = { w: 800, h: 600 }
  const base = fit({ w: 1000, h: 1000 }, stage)
  near(clampView({ s: 9, x: 0, y: 0 }, base, stage).s, MAX_SCALE)
  assert.deepEqual(clampView({ s: 0.3, x: 50, y: 50 }, base, stage), IDENTITY)
  assert.deepEqual(clampView({ s: 1, x: -80, y: 40 }, base, stage), IDENTITY)
})

test('a narrow axis stays centred while the picture is zoomed', () => {
  // A tall page at 1.5x in a wide stage is still narrower than the stage: no sideways movement.
  const stage = { w: 1400, h: 600 }
  const base = fit({ w: 600, h: 1400 }, stage)
  const b = bounds(base, stage, 1.5)
  near(b.xMin, b.xMax)
  const view = clampView({ s: 1.5, x: 999, y: -99999 }, base, stage)
  noGap(view, base, stage)
})

test('followPan: the clicked point stays put at the anchor, and the edges meet at the stage edges', () => {
  const stage = { w: 1200, h: 700 }
  const base = fit({ w: 1600, h: 1000 }, stage)
  const px = 640
  const py = 380
  const zoomed = zoomAround(IDENTITY, base, stage, CLICK_SCALE, px, py)
  const anchor = { px, py, x: zoomed.x, y: zoomed.y }
  const s = zoomed.s
  // Not moved: exactly the zoomed view.
  const still = followPan(anchor, base, stage, s, px, py)
  near(still.x, zoomed.x)
  near(still.y, zoomed.y)
  // At each stage edge, that edge of the picture meets the stage's edge.
  const b = bounds(base, stage, s)
  near(followPan(anchor, base, stage, s, stage.w, py).x, b.xMin)
  near(followPan(anchor, base, stage, s, 0, py).x, b.xMax)
  near(followPan(anchor, base, stage, s, px, stage.h).y, b.yMin)
  near(followPan(anchor, base, stage, s, px, 0).y, b.yMax)
  // Everywhere in between, smooth and never a gap.
  let last = Infinity
  for (let x = 0; x <= stage.w; x += 25) {
    const v = followPan(anchor, base, stage, s, x, py)
    noGap(v, base, stage)
    assert.ok(v.x <= last + 1e-9, 'the pan should move one way as the mouse moves the other')
    last = v.x
  }
})

test('wheel steps zoom in for a wheel up and out for a wheel down, and are capped per event', () => {
  assert.ok(wheelFactor(-100, 0, false) > 1)
  assert.ok(wheelFactor(100, 0, false) < 1)
  near(wheelFactor(-100000, 0, false), wheelFactor(-120, 0, false))
  // A trackpad pinch (ctrl+wheel with small deltas) is more sensitive than a mouse wheel.
  assert.ok(wheelFactor(-10, 0, true) > wheelFactor(-10, 0, false))
  // Line-mode wheels count as pixels.
  near(wheelFactor(-3, 1, false), wheelFactor(-48, 0, false))
})

test('a refused library enlargement can fall back to the scan itself', () => {
  assert.equal(
    libraryScan('https://digitalcollections.hcplc.org/iiif/2/p15391coll1:4247/full/1200,/0/default.jpg'),
    'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:4247/full/full/0/default.jpg',
  )
  assert.equal(
    libraryScan('https://digitalcollections.hcplc.org/iiif/2/p15391coll1:4247/full/480,/0/default.jpg'),
    'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:4247/full/full/0/default.jpg',
  )
  assert.equal(libraryScan('https://digitalcollections.hcplc.org/iiif/2/p15391coll1:4247/full/full/0/default.jpg'), null)
  assert.equal(libraryScan('https://commons.wikimedia.org/wiki/Special:FilePath/Villa_de_Leon.jpg?width=1200'), null)
})

test('fullResolution upgrades only to a larger size of the same file', () => {
  assert.equal(
    fullResolution('https://digitalcollections.hcplc.org/iiif/2/p15391coll1:3951/full/1200,/0/default.jpg'),
    'https://digitalcollections.hcplc.org/iiif/2/p15391coll1:3951/full/full/0/default.jpg',
  )
  assert.equal(
    fullResolution('https://digitalcollections.hcplc.org/iiif/2/p15391coll1:3951/full/full/0/default.jpg'),
    null,
  )
  assert.equal(
    fullResolution('https://archive.org/download/suniland_1925-02_1_5/page/n3_w1400.jpg'),
    'https://archive.org/download/suniland_1925-02_1_5/page/n3.jpg',
  )
  assert.equal(
    fullResolution(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Davis_Islands_1926.jpg/1280px-Davis_Islands_1926.jpg',
    ),
    'https://upload.wikimedia.org/wikipedia/commons/a/ab/Davis_Islands_1926.jpg',
  )
  assert.equal(
    fullResolution('https://commons.wikimedia.org/wiki/Special:FilePath/TPF_6-16-08_N80KW_(2669430112).jpg?width=480'),
    'https://commons.wikimedia.org/wiki/Special:FilePath/TPF_6-16-08_N80KW_(2669430112).jpg',
  )
  assert.equal(fullResolution('https://commons.wikimedia.org/wiki/Special:FilePath/TPF_6-16-08_N80KW_(2669430112).jpg'), null)
  // Previews with no documented larger size, and anything unknown, stay as they are.
  assert.equal(fullResolution('https://digitalcommons.usf.edu/dunn_postcards/3927/preview.jpg'), null)
  assert.equal(fullResolution('https://ark.digitalcommonwealth.org/ark:/50959/41687p72h/large_image'), null)
  assert.equal(fullResolution('https://example.com/photo.jpg'), null)
  assert.equal(fullResolution(null), null)
})
