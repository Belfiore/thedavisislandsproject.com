// The light the atlas is drawn in, for a sun anywhere in the sky. Pure: a sun goes in, numbers
// come out, and the scene sets its lights, fog, water and exposure from them. Nothing here
// draws, keeps time or remembers the last answer, so the same sun always gives the same light.
//
// The light of a clear day is the light the atlas has always had: the colours and strengths
// below are the ones the scene used when its sun was fixed, and for a sun 24 degrees up or
// higher the rig returns exactly those. Only the direction changes with the hour. Lower than
// that the sun warms and weakens, the sky's light gives way to dusk and then to night, and the
// lamps come on. Every value moves smoothly with the sun's height: there is no step at sunrise,
// sunset or anywhere else (tests/light.test.ts).
//
// The colours of the sky are the storm replay's, from sky.ts. Night is not a record of how dark
// the island is: it is drawn light enough to read the map by.
import { blend, clearSky, linear, mix, roomsOn, scaled, smooth, sunOf, sunVector, toLinear, type RGB, type Sun } from './sky'

/** The island map from above, that map as it is today, or the walk along East Davis. Each has its own daylight. */
export type Stage = 'map' | 'today' | 'walk'

/**
 * The sun the atlas is drawn under when it is given no time of day: mid-morning, in the
 * east-north-east, 48 degrees up. It lights the east and north walls and the west side of East
 * Davis, and leaves the faces turned from it in shade, so every block reads as a solid.
 */
export const fixedSun: Sun = sunOf(0.649, 0.743, -0.162)

/** The light of a clear day on each stage, as written: the atlas's own, from before it had a clock. */
export const daylight = {
  map: { sun: '#ffeed3', direct: 2.45, sky: '#f3f7fb', ground: '#e8dcc3', ambient: 1.5, haze: '#cfe2e6', backdrop: '#cfe2e6', blur: 1.5 },
  // Today's island is looked at beside its photographs, where the shade on a street is half as light as the street, and the
  // map's own is seven tenths. More of the same light comes from the sun here and less from the sky, so a surface in the open
  // keeps its colour and its shade is deeper and a little cooler. `bounce` is how much more than the sky's share a wall is
  // given from below: what sunlit paving throws back, which keeps a shaded wall light over dark shade on the ground.
  today: { sun: '#fff1df', direct: 3.2, sky: '#e9f1fb', ground: '#fcefdc', ambient: 1.02, bounce: 2.3, haze: '#cfe2e6', backdrop: '#cfe2e6', blur: 1.3 },
  walk: { sun: '#ffe6bf', direct: 2.3, sky: '#eef4ff', ground: '#f6ead4', ambient: 2.2, haze: '#d5e7e6', backdrop: '#adcfe4', blur: 2.6 },
}
/** The water's colours by day, as written (water.ts). */
export const waterTones = { shallow: '#63c4b4', coast: '#2f9aa3', deep: '#1c6288', sky: '#cfe6ee', glint: '#fff0cf', foam: '#e4f4ea' }

/** The light of night: what is left of the sky, and the glow of the city on it. It is brighter than
 *  a real night, because the whole island at once has to stay a map one can read: at the first
 *  strengths (0.74 and 0.98) the roofs and streets could not be told apart from above. */
export const nightlight = {
  map: { sky: '#6d83ad', ground: '#343d52', ambient: 1.2 },
  // Less from the sky and more from the lit streets: under the map's own night the roofs were the lightest things on the island.
  today: { sky: '#667ba6', ground: '#55535f', ambient: 1.12 },
  walk: { sky: '#7187b3', ground: '#3a4359', ambient: 1.55 },
  /** What multiplies the water, and the surfaces that take no light, after dark. */
  water: '#2b3a5a',
  /** The bay by the city's own glow: under the other it was a black hole round the island. */
  bay: '#46546f',
  unlit: '#5a6788',
}
/** The lowest the shadow-casting light is ever aimed from: a sun on the horizon would shadow the whole island. */
export const lowestLight = 5

export type Rig = {
  /** The way to the light that casts the shadows, as a unit vector: x east, y up, z south. */
  toward: [number, number, number]
  /** The sun's own light: its colour, and its strength, which is 0 once it has set. */
  sun: { colour: RGB; strength: number }
  /** The light of the whole sky from above and of the ground from below. */
  sky: { colour: RGB; ground: RGB; strength: number }
  /** The colour distance fades to, and how far one sees: 1 on a clear day, less in the haze of a low sun. */
  haze: RGB
  reach: number
  /** What is behind everything. */
  backdrop: RGB
  /** The water's colours, shallow to deep, the sky mirrored in it, the sun's glint and the foam at the wall. */
  water: { shallow: RGB; shore: RGB; deep: RGB; sky: RGB; glint: RGB; foam: RGB }
  /** What multiplies the picture before it is shown. */
  exposure: number
  /** 0 by day, 1 at night: how strongly lit windows and lamps show. */
  lamps: number
  /** True while the sun casts shadows worth drawing. */
  casts: boolean
  /** How soft a shadow's edge is: wider when the sun is low. */
  blur: number
  /** What multiplies surfaces that take no light: lettering, painted lines, markers. */
  unlit: RGB
}

const white: RGB = [1, 1, 1]
const times = (a: RGB, b: RGB): RGB => [a[0] * b[0], a[1] * b[1], a[2] * b[2]]
/** The water's uniforms have always been given their colours decoded twice; the picture is tuned to that. */
const twice = (hex: string): RGB => linear(hex).map(toLinear) as RGB
const sea = {
  shallow: twice(waterTones.shallow),
  shore: twice(waterTones.coast),
  deep: twice(waterTones.deep),
  sky: twice(waterTones.sky),
  glint: twice(waterTones.glint),
  foam: twice(waterTones.foam),
}
const lowSun = linear('#ff9a5a'),
  // Leaves under the storm replay's orange turned to the rust of a northern autumn. A clear sun three degrees up is a pale gold.
  goldSun = linear('#ffc78e')

/** The light for a sun, on the map or on the walk. */
export function rig(sun: Sun, stage: Stage = 'map'): Rig {
  const e = sun.elevation
  const noon = daylight[stage],
    night = nightlight[stage],
    // A low sun lies along the ground and lights little of it, so today's island then has the sky's light the map has always had.
    low = stage === 'today' ? daylight.map : noon
  const air = clearSky(e)
  // How much of the sun's own light arrives, and how much of the day's sky light.
  // Direct light holds through the computed sunset (the sun 0.833° below the horizon) and is
  // gone by four degrees down, so dusk still has a warm sun and a shadow, and civil night does not.
  const direct = smooth(-3.6, 11, e)
  // The hour before sunset is the warmest of the day: the sun lies along the streets and strikes the walls and the
  // sides of the trees full on. Today's island is drawn so; it was flat and gray for the half hour before the lamps came on.
  const gold = stage === 'today' ? smooth(-3.6, 1.5, e) * (1 - smooth(5, 20, e)) : 0
  // Day colours stay through sunset, so land and water keep the atlas teal and ivory rather than
  // falling toward night while the sun is still on the horizon.
  const day = smooth(-6.5, 3.2, e)
  // The sun's colour: the stage's own once it is well up, the storm replay's orange at the horizon.
  const high = smooth(0, 24, e)
  const sunColour = blend(stage === 'today' ? goldSun : lowSun, linear(noon.sun), high)
  // The sky's light warms a little while the sun is low. The storm horizon is mauve; over a whole
  // map that mauve reads as brown, so only a little of it is mixed in.
  const warm = air.low * 0.16
  const skyColour = blend(blend(linear(night.sky), linear(noon.sky), day), air.horizon, warm)
  // Far things keep the atlas's own pale haze through sunset, then fade to the night horizon.
  const atlas = smooth(-4.8, 1.2, e)
  const haze = blend(air.horizon, linear(noon.haze), atlas)
  const backdrop = blend(stage === 'walk' ? blend(air.zenith, air.horizon, 0.55) : air.horizon, linear(noon.backdrop), atlas)
  // The water takes the day's light as a whole, warmed a little by a low sun; the sky in it is the haze's.
  const wash = blend(blend(linear(stage === 'today' ? nightlight.bay : nightlight.water), white, stage === 'today' ? smooth(-6.5, 8, e) : day), scaled(sunColour, 1.08), warm * 0.35)
  const glow = direct > 0 ? scaled(times(sea.glint, [1, mix(sunColour[1] / linear(noon.sun)[1], 1, high), mix(sunColour[2] / linear(noon.sun)[2], 1, high)]), direct) : ([0, 0, 0] as RGB)
  return {
    toward: sunVector({ azimuth: sun.azimuth, elevation: Math.max(e, lowestLight) }),
    sun: { colour: sunColour, strength: noon.direct * direct * (1 + 1.45 * gold) },
    sky: { colour: skyColour, ground: scaled(blend(linear(night.ground), linear(noon.ground), day), 'bounce' in noon ? mix(1, noon.bounce, day * smooth(4, 30, e)) : 1), strength: mix(night.ambient, mix(low.ambient, noon.ambient, smooth(4, 30, e)), day) },
    haze,
    reach: 1 - 0.22 * air.low,
    backdrop,
    water: {
      shallow: times(sea.shallow, wash),
      shore: times(sea.shore, wash),
      deep: times(sea.deep, wash),
      // Looked down on, water mirrors the sky overhead and not the glow at its edge, which alone turns the whole bay maroon at dusk.
      // Today a little of the glow lies on it all the same through the last hour, or the bay stays at noon while the land turns gold.
      sky: blend(blend(stage === 'today' ? scaled(blend(air.horizon, air.zenith, 0.88), mix(1.7, 0.95, day)) : scaled(air.horizon, 0.8), sea.sky, atlas), air.horizon, 0.34 * gold),
      glint: glow,
      foam: times(sea.foam, wash),
    },
    exposure: 1,
    // Rooms are lit before the street is dark, so today's windows start to show while the sun is still up.
    lamps: stage === 'today' ? roomsOn(e) : 1 - smooth(-5, 0.5, e),
    casts: direct > 0.02,
    blur: noon.blur * (1 + 1.6 * (1 - smooth(6, 30, e))),
    unlit: blend(linear(nightlight.unlit), white, day),
  }
}
