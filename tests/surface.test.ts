import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { waterLevel } from '../src/atlas/water'
import { bared, behind, disposeSurfaces, grained, graining, laidUnder, setBack, shadowed, courseRun, fired, grainBytes, groundLevel, laid, laidToday, rollsGone, loose, paneOf, shared, strength, surfaced, worn } from '../src/atlas/surface'
import { cut, difference } from '../src/atlas/tone'
import { linear, scaled, type RGB } from '../src/atlas/sky'
import { survey } from '../src/content/streetscape'
import { tints } from '../src/atlas/street/surround'

test('surfaces: the grain is the same on every visit and centred, so a surface keeps its own colour on average', () => {
  const { data, size } = grainBytes()
  assert.equal(data.length, size * size * 4)
  assert.deepEqual([...grainBytes().data.slice(0, 64)], [...data.slice(0, 64)], 'made the same way twice')
  for (const [c, name] of [[0, 'fine grain'], [1, 'broad patches'], [2, 'streaks'], [3, 'stains']] as const) {
    let sum = 0,
      low = 255,
      high = 0
    for (let at = 0; at < size * size; at++) {
      const v = data[at * 4 + c]
      sum += v
      low = Math.min(low, v)
      high = Math.max(high, v)
    }
    const mean = sum / (size * size)
    assert.ok(Math.abs(mean - 127.5) < 0.75, `${name}: mean ${mean.toFixed(2)} of 255`)
    assert.ok(low === 0 || high === 255, `${name} fills its range (${low} to ${high})`)
  }
  // The streaks run along the tile's second axis: a column changes far less than a row.
  const at = (i: number, j: number) => data[(j * size + i) * 4 + 2]
  let across = 0,
    along = 0
  for (let k = 0; k < size - 1; k++) {
    across += Math.abs(at(k + 1, 40) - at(k, 40))
    along += Math.abs(at(40, k + 1) - at(40, k))
  }
  assert.ok(across > along * 2, `across ${across}, along ${along}`)
})

test('surfaces: the grain at its strongest stays under what the eye tells apart side by side, on every colour of the present scene', () => {
  const found = new Set<string>()
  const read = (text: string) => {
    for (const hex of text.match(/#[0-9a-fA-F]{6}\b/g) ?? []) found.add(hex.toLowerCase())
  }
  read(JSON.stringify(survey))
  read(readFileSync(new URL('../src/atlas/street/today.ts', import.meta.url), 'utf8'))
  read(JSON.stringify(tints))
  assert.ok(found.size > 100)
  // The furthest the grain and streaks together move a wall above its foot, and the grain and patches a roof.
  const wall = (strength.grain + strength.streaks) / 2,
    roof = (strength.grain + strength.patches + strength.course) / 2
  let worstWall = 0,
    worstRoof = 0,
    sum = 0
  for (const hex of found) {
    // The colour in the light of a plain day, as tone.test.ts lights it: half of full white is a fair middle.
    const base = scaled(linear(hex), 0.6) as RGB
    for (const sign of [-1, 1]) {
      worstWall = Math.max(worstWall, difference(cut(base), cut(scaled(base, 1 + sign * wall))))
      worstRoof = Math.max(worstRoof, difference(cut(base), cut(scaled(base, 1 + sign * roof))))
    }
    // The typical move is a third of the extreme: the grain is a spread, not two values.
    sum += difference(cut(base), cut(scaled(base, 1 + wall / 3)))
  }
  const typical = sum / found.size
  // CIEDE2000: 1 is about the least the eye can see, 2 is plain side by side.
  assert.ok(typical < 1, `typical ${typical.toFixed(2)}`)
  assert.ok(worstWall < 3.2, `a wall's darkest and lightest speck are ${worstWall.toFixed(2)} from its colour`)
  assert.ok(worstRoof < 6.5, `a roof's are ${worstRoof.toFixed(2)}`)
  // The shade at a wall's foot is shade, not grain: at most a tenth, and gone a little over a metre up.
  assert.ok(strength.foot <= 0.1 && strength.footHeight <= 1.2)
  assert.equal(groundLevel, 0.5)
  assert.ok(courseRun > 0.3 && courseRun < 0.6, 'a course is the size of a row of roofing, not a stripe')
})

test('surfaces: the weather of the present day is seen, as it is in the photographs, and stays within what they show', () => {
  // What the stains are: soft, a few metres across, and as far from the middle as they are in the tile.
  const { data, size } = grainBytes()
  let sum = 0
  for (let at = 0; at < size * size; at++) sum += (data[at * 4 + 3] / 255 - 0.5) ** 2
  const spread = Math.sqrt(sum / (size * size))
  assert.ok(spread > 0.1 && spread < 0.25, `the stains are ${spread.toFixed(2)} from the middle`)
  // On the aerials the lightness of one roof, road, drive or wall goes 2 to 12 levels of 255 either way, by the photograph's own steps.
  for (const [name, by] of [...Object.entries({ roof: Math.hypot(worn.blotches, worn.streaks), flat: worn.ponds, wall: worn.trowel }), ...Object.entries(loose).flatMap(([made, l]) => (made === 'pool' ? [] : [[made, l.worn] as const]))]) {
    const levels = 170 * by * spread
    assert.ok(levels > 1.8 && levels < 12, `${name}: ${levels.toFixed(1)} levels`)
  }
  assert.equal(loose.pool!.worn, 0, 'water is not stained')
  // It is a fact of today: an earlier year keeps its surfaces as they were drawn.
  const source = readFileSync(new URL('../src/atlas/surface.ts', import.meta.url), 'utf8')
  const shader = source.slice(source.indexOf('#elif defined(ATLAS_GRAIN)'), source.indexOf('#if defined(ATLAS_LIT) && defined(ATLAS_GRAIN)'))
  assert.ok(shader.includes('bool now = atlasToday > 0.5;'))
  for (const line of shader.split('\n').filter((l) => l.includes('worn.'))) assert.match(line, /if \(now|if \(tabs\)|else if \(pitched\)|else tone/)
  assert.ok(shader.includes('bool tabs = now && pitched'), 'the speckle of shingle is today\'s too')
  assert.ok(shader.indexOf('if (!now) tone') < shader.indexOf('worn.streaks'), 'the roofs of an earlier year come first')
})

test('surfaces: every window has a number of its own from 1 to 255, and nothing else has one', () => {
  const seen = new Set<number>()
  for (let part = 1; part < 400; part++)
    for (let face = 0; face < 12; face++) {
      const pane = paneOf(part, face)
      assert.ok(Number.isInteger(pane) && pane >= 1 && pane <= 255)
      assert.equal(paneOf(part, face), pane)
      seen.add(pane)
    }
  assert.ok(seen.size > 250, `${seen.size} of 255 numbers in use`)
})

test('surfaces: the grain is a define that a slow machine switches off, glass is only for the material windows are drawn with, and the land of a past year takes neither', async () => {
  const T = await import('three')
  const { surfaced, grained } = await import('../src/atlas/surface')
  const { Surface } = await import('../src/atlas/geometry')
  const wall = surfaced(new T.MeshLambertMaterial()),
    glass = surfaced(new T.MeshPhongMaterial(), { grain: false, glass: true })
  assert.ok('ATLAS_GRAIN' in wall.defines! && !('ATLAS_GLASS' in wall.defines!))
  assert.ok('ATLAS_GLASS' in glass.defines! && !('ATLAS_GRAIN' in glass.defines!))
  // Every surfaced material of one kind is drawn by one program.
  assert.equal(wall.customProgramCacheKey(), surfaced(new T.MeshLambertMaterial()).customProgramCacheKey())
  const version = wall.version
  const wet = surfaced(new T.MeshLambertMaterial(), { kept: true })
  grained(false)
  assert.ok(!('ATLAS_GRAIN' in wall.defines!) && wall.version > version, 'the grain goes, and the material is compiled again')
  assert.ok('ATLAS_GLASS' in glass.defines!, 'glass stays glass without the grain')
  assert.ok('ATLAS_GRAIN' in wet.defines!, 'and water keeps the sky in it, on which its tone counts')
  grained(true)
  assert.ok('ATLAS_GRAIN' in wall.defines! && !('ATLAS_GRAIN' in glass.defines!))
  // For the first picture every patched material is drawn by the renderer's own shader, exactly as an unpatched one is.
  const { bared } = await import('../src/atlas/surface')
  const untouched = new T.MeshLambertMaterial()
  bared(true)
  assert.deepEqual(wall.defines, {})
  assert.deepEqual(glass.defines, {})
  assert.equal(wall.customProgramCacheKey(), untouched.customProgramCacheKey())
  assert.equal(wall.onBeforeCompile, untouched.onBeforeCompile)
  // Given back, the surfaces are what they were, and the material is compiled again.
  const before = wall.version
  bared(false)
  assert.ok('ATLAS_GRAIN' in wall.defines! && 'ATLAS_GLASS' in glass.defines! && wall.version > before)
  assert.equal(wall.customProgramCacheKey(), 'atlas-surface')
  // A surface is plain unless it is asked to be finished: eras.ts and lots.ts never ask.
  const land = new Surface()
  land.tri([0, 0, 0], [1, 0, 0], [0, 0, 1], new T.Color('#888888'))
  assert.equal(land.mesh().material.defines?.ATLAS_GRAIN, undefined)
  assert.equal(land.mesh(undefined, true).material.defines?.ATLAS_GRAIN, '')
  for (const file of ['eras.ts', 'lots.ts']) {
    const source = readFileSync(new URL('../src/atlas/' + file, import.meta.url), 'utf8')
    assert.ok(!/\.mesh\([^)]/.test(source) && !source.includes('surfaced'), `${file} draws its land as it always did`)
  }
})

test('a pixel looks at the shadow map as often as the scene says: five times, once on a slow machine, never at night', () => {
  const shader = { uniforms: {} as Record<string, unknown>, vertexShader: '', fragmentShader: 'before\n#include <shadowmap_pars_fragment>\nafter' }
  shadowed(shader as unknown as Parameters<typeof shadowed>[0])
  assert.equal(shader.uniforms.atlasShade, shared.atlasShade)
  const text = shader.fragmentShader
  // The renderer's own text is what is changed: should an update of it read otherwise, this says so.
  assert.match(text, /uniform int atlasShade;/)
  assert.match(text, /if \( frustumTest && atlasShade == 1 \) shadow = texture\( shadowMap, shadowCoord\.xyz \);\s*else if \( frustumTest && atlasShade > 1 \) \{\s*vec2 texelSize/)
  assert.doesNotMatch(text, /if \( frustumTest \)/)
  assert.equal(shared.atlasShade.value, 5)
})

test('surfaces: without the grain a pane, a metal roof and a tiled one keep their look, worked out at the corners of a face', () => {
  const source = readFileSync('src/atlas/surface.ts', 'utf8')
  // One table says how bright each is, for the picture with the grain and for the one without it.
  assert.equal(source.match(/sheenGLSL\('/g)?.length, 2)
  const light = source.slice(source.indexOf('#if defined(ATLAS_LIT) && !defined(ATLAS_GRAIN)'), source.indexOf('#if defined(ATLAS_LIT) && defined(ATLAS_GRAIN)'))
  assert.ok(light.includes('atlasRows') && light.includes('atlasSheen') && !light.includes('texture2D'), 'and no picture is read for it')
  // Years before the present are drawn as they were.
  assert.ok(source.includes('atlasRows = vec4(0.0);\n    if (atlasToday > 0.5) {'))
  // And as only the present day has them, the rows are those of the tile as it is laid today, gone from the picture as soon.
  grained(false)
  const wall = surfaced(new T.MeshLambertMaterial())
  const shader = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader } as T.WebGLProgramParametersWithUniforms
  wall.onBeforeCompile(shader, undefined as unknown as T.WebGLRenderer)
  grained(true)
  const today = { ...laid['barrel-tile']!, ...laidToday['barrel-tile'] }
  assert.ok(shader.vertexShader.includes(`), ${+(today.lap! + today.row![0] * 0.5).toFixed(5)}, ${+(today.round! * 0.5).toFixed(5)});`), 'the rows of a tiled roof')
  assert.ok(light.includes('atlasRows.w > 0.0 ? ${fixed(rollsGone.today)}'))
})

test('level sheets a finger apart are set back in their order, so that no lower one shows through in combs of lines, and never as far as the water', () => {
  const order = ['land', 'lawn', 'worn', 'field'] as const
  for (const tilt of [10, 30, 50, 65, 77])
    for (const zoom of [0.45, 1, 3, 5, 8, 12, 20, 60]) {
      // A pixel's worth of the view in meters, and how fast a level place goes away from the eye over it.
      const sharp = (800 * zoom) / 2400
      const level = Math.cos((tilt * Math.PI) / 180), lean = Math.tan((tilt * Math.PI) / 180)
      const back = order.map((name) => setBack(behind[name], sharp, level))
      back.forEach((v, i) => assert.ok(v > (back[i + 1] ?? 0), `${order[i]} at ${tilt} degrees and zoom ${zoom}`))
      // Where the lawns are told apart a sheet stands clear of the next by more than a corner is moved by a card that counts in sixteenths of a pixel: half of one.
      if ((zoom >= 3 && tilt <= 50) || (zoom >= 8 && tilt <= 65)) back.forEach((v, i) => assert.ok(v - (back[i + 1] ?? 0) > 1 / 32, `${order[i]} at ${tilt} degrees and zoom ${zoom}: ${v}`))
      assert.ok((back[0] * lean) / sharp <= 0.25 * (0.5 - waterLevel) * level + 1e-9, `the land goes under the water at ${tilt} degrees and zoom ${zoom}`)
    }
  assert.equal(setBack(behind.land, 10, 1), 0)
  // The map sets them back by its own view, and a walker's eye does not.
  const material = new T.MeshLambertMaterial()
  laidUnder(material, behind.lawn)
  const seen = (camera: T.Camera) => {
    camera.position.set(0, 80, 60)
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    ;(material.onBeforeRender as unknown as (...a: unknown[]) => void)({ domElement: { height: 800 } }, null, camera)
    return material.polygonOffset
  }
  assert.ok(seen(new T.OrthographicCamera(-120, 120, 120, -120)) && Math.abs(material.polygonOffsetFactor - behind.lawn) < 1e-9)
  assert.ok(!seen(new T.PerspectiveCamera()))
})

test('a map that is closed leaves nothing of its hour or its year to the next one', () => {
  const names = ['atlasLit', 'atlasGlow', 'atlasHomes', 'atlasToday'] as const
  for (const name of names) shared[name].value = 1
  shared.atlasSky.value.setRGB(0.01, 0.02, 0.03)
  grained(false)
  bared(true)
  disposeSurfaces()
  for (const name of names) assert.equal(shared[name].value, 0, name)
  assert.ok(shared.atlasSky.value.b > 0.8, 'the panes of the next map begin at night')
  assert.ok(graining(), 'the next map begins without its grain')
})

test('surfaces: a tile roof of today is ribs down its slope and not a patchwork of tiles', () => {
  // Until December 25, 2026, two tiles beside each other lay up to 42 parts in a hundred apart in tone and as far again in warmth: pale spots on orange.
  const today = { ...laid['barrel-tile']!, ...laidToday['barrel-tile'] }
  assert.ok(today.vary + fired.today[1] * 0.2 <= today.round! / 3, 'one tile differs from the next by far less than its crown from its gutter')
  assert.ok(fired.today[1] < fired.then[1] / 3 && fired.today[0] < fired.then[0])
  assert.ok(today.lap! < laid['barrel-tile']!.lap!)
  // How far the rolls swing to either side of the roof's tone in the picture. On the photograph, whose pixels are a quarter of a roll wide,
  // it is 8 parts in a hundred on half of 577 slopes, 13 on one in four and 19 on one in ten. For some hours of that day ours swung by 25: stripes as of corduroy.
  const screen = (v: number) => 1.055 * v ** (1 / 2.4) - 0.055
  const [crown, gutter] = [1, -1].map((side) => screen(0.3 * (1 + (side * today.round!) / 2)))
  const swing = (crown - gutter) / (crown + gutter)
  assert.ok(swing > 0.08 && swing < 0.19, `the rolls swing by ${swing.toFixed(3)}`)
  // Finer than about two pixels they are gone: drawn on, they beat with the pixels and stand as broad stripes and as teeth at the eave.
  assert.ok(1 / rollsGone.today > 1.8 && rollsGone.then === 0.7)
  assert.deepEqual(today.piece, laid['barrel-tile']!.piece, 'the landmarks set their gutters and ridges by it')
})
