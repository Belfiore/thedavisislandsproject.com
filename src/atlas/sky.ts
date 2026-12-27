// The sun over the island and the colours of a clear sky. Pure: no drawing, no clock of its own.
// The storm replay and the atlas both read the sun and the sky from here, so a sunset is the same
// sunset in each.
//
// Colours are linear RGB triples, the space three.js lights and mixes in. A hex value is the
// colour as written for a screen, and `linear` converts it.

export type RGB = [number, number, number]
/** The sun as seen from the island: degrees above the horizon, and its compass bearing in degrees. */
export type Sun = { elevation: number; azimuth: number }

export const DAY = 86400000
export const rad = Math.PI / 180
/** The point the sun is worked out for: the island, as the storms compiler has it. */
export const island = { lon: -82.455, lat: 27.918 }

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
/** 0 at `from`, 1 at `to`, eased at both ends. */
export const smooth = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from))
  return t * t * (3 - 2 * t)
}
/** How far the rooms of today's island are lit for a sun height in degrees, 0 by day to 1 at night: from a little before sunset, for a room is dark before the street is. */
export const roomsOn = (elevation: number) => 1 - smooth(-4.2, 4.6, elevation)
/** From `a` at 0 to `b` at 1, and exactly `a` and `b` at the ends. */
export const mix = (a: number, b: number, t: number) => a * (1 - t) + b * t
export const blend = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const scaled = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k]

/** One channel of a screen colour, 0 to 1, as linear light: the sRGB curve as three.js has it. */
export const toLinear = (c: number) => (c < 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4))
/** A screen colour as linear RGB, the way three.js reads a hex value. */
export function linear(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16)
  return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)]
}
const encode = (c: number) => (c < 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 0.41666) - 0.055)
/** Linear RGB as the screen shows it, each channel 0 to 1. */
export const screen = (c: RGB): RGB => [encode(clamp(c[0])), encode(clamp(c[1])), encode(clamp(c[2]))]

/** The sun over the island: degrees above the horizon and its compass bearing. Good to a fraction of a degree. */
export function sunAt(time: number, at = island): Sun {
  const d = time / DAY + 2440587.5 - 2451545
  const g = (357.529 + 0.98560028 * d) * rad
  const q = 280.459 + 0.98564736 * d
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad
  const e = (23.439 - 0.00000036 * d) * rad
  const ascension = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l))
  const declination = Math.asin(Math.sin(e) * Math.sin(l))
  const sidereal = ((18.697374558 + 24.06570982441908 * d) % 24) * 15 + at.lon
  const hour = sidereal * rad - ascension
  const lat = at.lat * rad
  const elevation = Math.asin(
    Math.sin(lat) * Math.sin(declination) + Math.cos(lat) * Math.cos(declination) * Math.cos(hour),
  )
  const azimuth = Math.atan2(
    -Math.sin(hour),
    Math.tan(declination) * Math.cos(lat) - Math.sin(lat) * Math.cos(hour),
  )
  return { elevation: elevation / rad, azimuth: (azimuth / rad + 360) % 360 }
}

/**
 * The way to the sun as a unit vector in the scene: x east, y up, z south. A sun due north
 * (bearing 0) on the horizon is (0, 0, -1).
 */
export function sunVector(sun: Sun): [number, number, number] {
  const el = sun.elevation * rad,
    az = sun.azimuth * rad
  return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)]
}
/** The sun a scene vector points to: the inverse of `sunVector`. */
export function sunOf(x: number, y: number, z: number): Sun {
  const l = Math.hypot(x, y, z) || 1
  return { elevation: Math.asin(y / l) / rad, azimuth: (Math.atan2(x, -z) / rad + 360) % 360 }
}

/**
 * The sky's colours as written. Each run of three is night, twilight, day. The grey and cloud
 * rows belong to the storm replay's overcast; the clear rows are shared with the atlas.
 */
export const skyPalette = {
  zenith: ['#050a16', '#1c2c58', '#2f6cb6'],
  horizon: ['#0c1422', '#705a74', '#a3c9e6'],
  warmHorizon: '#e8b088',
  grey: ['#0a0d13', '#222a36', '#6d7880', '#3f484f'],
  greyLow: ['#0d1118', '#39414d', '#919ba1', '#59636a'],
  twilight: '#ff8a48',
  sun: ['#ff9a5a', '#fff2df'],
  cloudLit: ['#10141b', '#414b59', '#f3f5f6', '#98a2a8', '#ffc79a'],
  cloudDark: ['#07090d', '#1c222b', '#8a949c', '#353e45'],
}

const zenith = skyPalette.zenith.map(linear),
  horizon = skyPalette.horizon.map(linear),
  warmHorizon = linear(skyPalette.warmHorizon),
  twilight = linear(skyPalette.twilight),
  sunTones = skyPalette.sun.map(linear)

/**
 * A clear sky for a sun height in degrees: the colour overhead and at the horizon, the twilight
 * glow, the colour of the sun's light, and three shares from 0 to 1. `day` is how much of the
 * daylight there is, `low` how near the sun is to the horizon on either side of it, and `power`
 * how much of the sun's own light reaches the ground. The storm replay's sky under no cloud.
 */
export function clearSky(elevation: number) {
  const day = smooth(-7, 9, elevation)
  const low = smooth(-9, -1, elevation) * (1 - smooth(3, 17, elevation))
  const up = smooth(-12, -3, elevation),
    high = smooth(-3, 12, elevation)
  return {
    day,
    low,
    power: smooth(-2, 14, elevation),
    zenith: blend(blend(zenith[0], zenith[1], up), zenith[2], high),
    horizon: blend(blend(blend(horizon[0], horizon[1], up), horizon[2], high), warmHorizon, low * 0.6),
    twilight: scaled(twilight, low * 0.55),
    sun: blend(sunTones[0], sunTones[1], smooth(0, 24, elevation)),
  }
}
