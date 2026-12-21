// How the lit picture is fitted to a screen, and the arithmetic for choosing how. Pure.
//
// Until the atlas had a clock its picture was shown as it was lit: anything brighter than the
// screen's white was cut off at white. By day that is nearly everything a reader sees, and it
// keeps a surveyed colour exactly the colour that was surveyed. With a sun that sets, a lamp or a
// glint can be several times white, and cut off it loses its colour.
//
// Three ways of fitting were measured against the 164 colours of the street survey and the
// dressing, each as a sunlit roof, a sunlit wall and a wall in shade (tests/tone.test.ts), by the
// CIEDE2000 difference from the picture as it was, where 2.3 is about the least the eye notices:
//
//   three.js ACES              mean 4.4 to 4.5, worst 7.3   repaints nearly every colour
//   three.js neutral (Khronos) mean 3.6 to 4.5, worst 9.5   takes light off every colour to deepen the blacks
//   the curve below            mean 0.00, worst 0.03
//
// The curve here is the neutral one without its toe: it leaves a colour alone until its brightest
// channel passes `knee`, and above that eases it toward white as the neutral curve does. A
// surveyed colour in sun or in shade stays where it was; only what was already burning out changes.
import { clamp, screen, type RGB } from './sky'

/** The brightest a channel may be and still be shown untouched. */
export const knee = 0.9
/** How far a colour that is being eased toward white loses its hue: the Khronos curve's figure. */
const desaturation = 0.15

/** The atlas's own fit: nothing below the knee, the Khronos shoulder above it. */
export function shoulder(c: RGB): RGB {
  const peak = Math.max(c[0], c[1], c[2])
  if (peak < knee) return c
  const d = 1 - knee
  const to = 1 - (d * d) / (peak + d - knee)
  const g = 1 - 1 / (desaturation * (peak - to) + 1)
  return c.map((v) => ((v * to) / peak) * (1 - g) + to * g) as RGB
}
/** The same in GLSL, in place of three.js's empty CustomToneMapping. */
export const shoulderGLSL = /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < ${knee.toFixed(4)} ) return color;
	float d = 1. - ${knee.toFixed(4)};
	float newPeak = 1. - d * d / ( peak + d - ${knee.toFixed(4)} );
	color *= newPeak / peak;
	float g = 1. - 1. / ( ${desaturation.toFixed(4)} * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}`

/** three.js's NeutralToneMapping (Khronos PBR Neutral), at an exposure of 1. */
export function neutral(c: RGB): RGB {
  const start = 0.8 - 0.04
  const x = Math.min(c[0], c[1], c[2])
  const offset = x < 0.08 ? x - 6.25 * x * x : 0.04
  const moved = c.map((v) => v - offset) as RGB
  const peak = Math.max(...moved)
  if (peak < start) return moved
  const d = 1 - start
  const to = 1 - (d * d) / (peak + d - start)
  const g = 1 - 1 / (desaturation * (peak - to) + 1)
  return moved.map((v) => ((v * to) / peak) * (1 - g) + to * g) as RGB
}
/** three.js's ACESFilmicToneMapping, at an exposure of 1. */
export function aces(c: RGB): RGB {
  const [r, g, b] = c.map((v) => v / 0.6)
  const fit = (v: number) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)
  const i = [0.59719 * r + 0.35458 * g + 0.04823 * b, 0.076 * r + 0.90834 * g + 0.01566 * b, 0.0284 * r + 0.13383 * g + 0.83777 * b].map(fit)
  return [clamp(1.60475 * i[0] - 0.53108 * i[1] - 0.07367 * i[2]), clamp(-0.10208 * i[0] + 1.10813 * i[1] - 0.00605 * i[2]), clamp(-0.00327 * i[0] - 0.07276 * i[1] + 1.07602 * i[2])]
}
/** Cut off at white: what the atlas did before. */
export const cut = (c: RGB): RGB => [clamp(c[0]), clamp(c[1]), clamp(c[2])]

/** A linear colour as CIE L*a*b* under D65, the space colour differences are measured in. */
export function lab(c: RGB): [number, number, number] {
  const [r, g, b] = cut(c)
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116)
  const x = f((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047),
    y = f(0.2126729 * r + 0.7151522 * g + 0.072175 * b),
    z = f((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
/** The difference between two linear colours as the eye judges it: CIEDE2000. About 1 is the least that can be seen side by side. */
export function difference(p: RGB, q: RGB) {
  const [l1, a1, b1] = lab(p),
    [l2, a2, b2] = lab(q)
  const rad = Math.PI / 180
  const cBar = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2
  const k = 0.5 * (1 - Math.sqrt(cBar ** 7 / (cBar ** 7 + 25 ** 7)))
  const A1 = a1 * (1 + k),
    A2 = a2 * (1 + k)
  const C1 = Math.hypot(A1, b1),
    C2 = Math.hypot(A2, b2)
  const hue = (a: number, b: number) => (a === 0 && b === 0 ? 0 : (Math.atan2(b, a) / rad + 360) % 360)
  const h1 = hue(A1, b1),
    h2 = hue(A2, b2)
  const dL = l2 - l1,
    dC = C2 - C1
  let dh = h2 - h1
  if (C1 * C2 === 0) dh = 0
  else if (dh > 180) dh -= 360
  else if (dh < -180) dh += 360
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin((dh * rad) / 2)
  const L = (l1 + l2) / 2,
    C = (C1 + C2) / 2
  let h = h1 + h2
  if (C1 * C2 !== 0) h = Math.abs(h1 - h2) <= 180 ? h / 2 : h < 360 ? (h + 360) / 2 : (h - 360) / 2
  const t = 1 - 0.17 * Math.cos((h - 30) * rad) + 0.24 * Math.cos(2 * h * rad) + 0.32 * Math.cos((3 * h + 6) * rad) - 0.2 * Math.cos((4 * h - 63) * rad)
  const sl = 1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2),
    sc = 1 + 0.045 * C,
    sh = 1 + 0.015 * C * t
  const rt = -2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad)
  return Math.sqrt((dL / sl) ** 2 + (dC / sc) ** 2 + (dH / sh) ** 2 + rt * (dC / sc) * (dH / sh))
}
/** A fitted colour as the 0 to 255 the screen is sent. */
export const shown = (c: RGB) => screen(c).map((v) => Math.round(v * 255)) as RGB
