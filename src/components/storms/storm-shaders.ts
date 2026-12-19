// The storm replay's own materials: the sky and its cloud deck, the bay and the water over the
// land, the rain, and the island's lights. Everything else in the picture is the atlas's
// geometry, with a film of wet laid over it (see `soak` in storm-scene.ts).
//
// Colours are worked in linear light and tone-mapped at the end, as three's own materials are.

/** What every material reads of the sky, declared once. */
const sky = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uTwilight;
uniform vec3 uCloudLit;
uniform vec3 uCloudDark;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uCover;
uniform float uFlash;
uniform vec3 uFlashDir;
/** The clear sky along a direction: paler at the horizon, and warm toward a low sun. */
vec3 skyBase(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(uHorizon, uZenith, pow(h, 0.42));
  vec2 toSun = normalize(uSunDir.xz + vec2(1e-5));
  float toward = max(dot(normalize(d.xz + vec2(1e-5)), toSun), 0.0);
  return c + uTwilight * pow(1.0 - h, 5.0) * (0.3 + 0.7 * toward * toward);
}
/** Sheet lightning: a soft bloom in the cloud toward where it struck. */
vec3 flashGlow(vec3 d) {
  float toward = max(dot(normalize(d), uFlashDir), 0.0);
  return vec3(0.72, 0.8, 1.0) * uFlash * (0.25 + 1.4 * pow(toward, 3.0));
}
float fogAmount(float distance) {
  float f = uFogDensity * distance;
  return 1.0 - exp(-f * f);
}
`
/** The shadow of the cloud deck on the ground and the bay, sliding with the wind. */
const shade = /* glsl */ `
uniform sampler2D uNoise;
uniform float uShade;
float cloudShade(vec2 p, vec2 drift) {
  float n = texture2D(uNoise, p * 0.00021 + drift * 0.0011).r * 0.6 + texture2D(uNoise, p * 0.00058 + drift * 0.0024 + 0.37).g * 0.4;
  float from = mix(0.7, 0.24, uCover);
  return uShade * smoothstep(from, from + 0.22, n);
}
`

export const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * at;
  // Always behind everything else.
  gl_Position.z = gl_Position.w;
}`

export const skyFragment = /* glsl */ `
${sky}
uniform sampler2D uNoise;
uniform float uTime;
uniform vec2 uWind;
uniform float uScud;
uniform float uMist;
uniform float uDetail;
varying vec3 vDir;
float deck(vec2 p, vec2 drift) {
  float a = texture2D(uNoise, p * 0.05 + drift * 0.004).r;
  float b = texture2D(uNoise, p * 0.125 + drift * 0.009 + 0.37).g;
  float c = texture2D(uNoise, p * 0.41 + drift * 0.021).b;
  return a * 0.56 + b * 0.3 + c * 0.14;
}
void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 colour = skyBase(d);
  float toSun = max(dot(d, uSunDir), 0.0);
  vec3 sun = uSunColor * (smoothstep(0.99986, 0.99997, toSun) * 30.0 + pow(toSun, 420.0) * 1.4 + pow(toSun, 22.0) * 0.16);

  // The cloud deck: the dome flattened onto a ceiling, two decks of it sliding at their own speeds.
  vec2 p = d.xz / (up + 0.17);
  vec2 drift = uWind * uTime;
  float n = deck(p, drift);
  float from = mix(0.74, 0.2, uCover);
  float density = smoothstep(from, from + mix(0.2, 0.36, uCover), n);
  // Thickness toward the sun against thickness here: thin edges catch the light, bellies stay dark.
  // At the plainer levels the deck is read once, and lit evenly.
  float lit = 0.52;
  if (uDetail > 0.5) lit = clamp((n - deck(p + uSunDir.xz * 0.7, drift)) * 3.2 + 0.52, 0.0, 1.0);
  vec3 cloud = mix(uCloudDark, uCloudLit, lit * (1.0 - density * 0.5));
  cloud += uSunColor * pow(toSun, 5.0) * 0.22 * (1.0 - density);
  // Low scud under a storm, torn and quick.
  float torn = texture2D(uNoise, p * 0.21 + drift * 0.034 + 0.11).g;
  if (uDetail > 0.5) torn = torn * 0.68 + texture2D(uNoise, p * 0.74 + drift * 0.07).r * 0.32;
  float scud = smoothstep(0.5, 0.78, torn) * uScud;

  float rise = smoothstep(0.0, 0.2, up);
  colour += sun * (1.0 - density) * (1.0 - scud);
  colour = mix(colour, cloud, density * mix(0.4, 1.0, rise));
  colour = mix(colour, uCloudDark * 0.72, scud * rise * 0.75);
  colour += flashGlow(d) * (0.2 + 0.8 * density) * rise;
  // The horizon is lost in haze, and more of it in rain.
  colour = mix(uFogColor, colour, smoothstep(-0.03, 0.07 + uMist * 0.3, d.y));
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** How high the water stands, in scene metres, from the gauge and the level a place floods at. */
const stand = /* glsl */ `
uniform sampler2D uShore;
uniform sampler2D uReach;
uniform vec4 uFrame;
uniform float uLevel;
uniform float uGround;
uniform float uDatum;
/** x: metres out to sea, y: metres inland. Off the map it is open water. */
vec2 shoreAt(vec2 p) {
  vec2 uv = (p - uFrame.xy) * uFrame.zw;
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  vec2 f = texture2D(uShore, uv).rg;
  return mix(vec2(520.0, 0.0), f * f * 520.0, inside.x * inside.y);
}
/** Feet above NAVD88 at which the bay reaches a place. Out in the bay it is the datum the picture is drawn to. */
float reachAt(vec2 p, float sea) {
  vec2 uv = (p - uFrame.xy) * uFrame.zw;
  float local = texture2D(uReach, uv).r * 25.5;
  // Off a shore the bay has not come over, the water is simply the bay. Off a flooded one, the water
  // on the land and the bay beyond it are joined over the first metres.
  float below = 1.0 - smoothstep(0.0, 0.3, uLevel - local);
  return mix(local, uDatum, max(smoothstep(4.0, 46.0, sea), below * smoothstep(0.0, 3.0, sea)));
}
/** The bed of the bay near the island. Illustrative: the lidar has no depths. */
float bedAt(float sea) {
  return -1.7 - 2.8 * smoothstep(0.0, 200.0, sea);
}
`

export const waterVertex = /* glsl */ `
${stand}
varying vec3 vWorld;
void main() {
  vec4 at = modelMatrix * vec4(position, 1.0);
  #ifdef FAR
  float depth = uLevel - uDatum;
  #else
  float sea = shoreAt(at.xz).x;
  float depth = uLevel - reachAt(at.xz, sea);
  #endif
  // One foot of water is 0.3048 m, drawn true to scale above the ground it stands on.
  at.y = uGround + depth * 0.3048;
  vWorld = at.xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`

export const waterFragment = /* glsl */ `
${sky}
${stand}
uniform sampler2D uRipple;
uniform sampler2D uLights;
uniform vec4 uLightFrame;
uniform vec3 uGlow;
uniform float uNight;
uniform float uTime;
uniform vec2 uWind;
uniform float uChop;
uniform float uMurk;
uniform vec3 uShallow;
uniform vec3 uDeep;
uniform vec3 uAmbient;
uniform float uDetail;
varying vec3 vWorld;
${shade}
vec3 wave(vec2 p, float size, vec2 drift) {
  return texture2D(uRipple, p / size + drift * uTime).rgb - vec3(0.5, 0.5, 0.0);
}
void main() {
  vec2 p = vWorld.xz;
  vec2 shore = shoreAt(p);
  float sea = shore.x;
  #ifdef FAR
  if (sea < 50.0) discard;
  float depth = uLevel - uDatum;
  float standing = 1.0;
  float sheet = 0.0;
  #else
  if (sea > 50.0) discard;
  float depth = uLevel - reachAt(p, sea);
  // The bay, and the first metres of land behind the wall, are always water where the ground lets
  // it show. Farther in, a place is wet only once the gauge has passed the level that reaches it.
  float always = 1.0 - smoothstep(3.0, 6.0, shore.y);
  float standing = max(always, smoothstep(0.0, 0.25, depth));
  if (standing < 0.02) discard;
  float sheet = 1.0 - always;
  #endif
  float column = vWorld.y - bedAt(sea);
  // Where the bay has drawn back below its bed there is no water to draw.
  if (column < 0.03) discard;
  float offshore = clamp(sea / 520.0, 0.0, 1.0);

  vec3 toEye = cameraPosition - vWorld;
  float far = length(toEye);
  vec3 eye = toEye / far;
  // Ripples at four scales run before the wind; a storm steepens them and adds a long swell.
  vec2 along = normalize(uWind + vec2(1e-4));
  vec2 across = vec2(-along.y, along.x);
  float calm = mix(0.4, 1.0, smoothstep(0.0, 0.3, offshore)) * (1.0 - 0.55 * sheet);
  vec3 a = wave(p, 17.0, along * 0.07 + across * 0.012);
  vec3 b = wave(p.yx, 53.0, along.yx * 0.034 - across.yx * 0.01);
  vec3 c = wave(p, 151.0, along * 0.016);
  // The longest ripple and the whitecaps are left to the fuller levels.
  vec3 d = uDetail > 0.5 ? wave(p.yx + 37.0, 610.0, along.yx * 0.0036) : vec3(0.0, 0.0, 0.5);
  vec2 slope = (a.xy * 0.6 + b.xy * 0.7 + c.xy * 0.6 + d.xy * 0.35) * calm * uChop;
  float swell = sin(dot(p, along) * 0.21 - uTime * 1.5) + 0.6 * sin(dot(p, along * 0.83 + across * 0.31) * 0.34 - uTime * 2.1);
  // From far off the swell is finer than a pixel, and is left out.
  slope += along * swell * 0.09 * max(uChop - 0.6, 0.0) * smoothstep(20.0, 160.0, sea) * (1.0 - smoothstep(500.0, 1900.0, far));
  vec3 n = normalize(vec3(-slope.x * 0.62, 1.0, -slope.y * 0.62));

  // The body of the water: green shallows and a deeper bay, greyed and browned as the storm stirs it.
  vec3 body = mix(uShallow, uDeep, smoothstep(0.0, 0.3, offshore));
  body *= 0.9 + 0.16 * d.z + 0.06 * c.z;
  float shaded = 1.0 - cloudShade(p, uWind * uTime);
  vec3 light = uAmbient + uSunColor * max(dot(n, uSunDir), 0.0) * 0.55 * shaded;
  vec3 colour = body * light;
  // The sky in the surface, more of it at a glancing angle.
  vec3 r = reflect(-eye, n);
  r.y = abs(r.y);
  vec3 above = mix(skyBase(r), mix(uCloudDark, uCloudLit, 0.45), uCover * 0.85) + flashGlow(r) * 0.6;
  float mirror = 0.03 + 0.97 * pow(1.0 - max(dot(n, eye), 0.0), 5.0);
  mirror = min(mirror, 0.9) * mix(1.0, 0.62, uMurk);
  // By night the eye finds water by the sky in it: the picture gives it a little more than physics would.
  mirror = max(mirror, 0.55 * uNight);
  colour = mix(colour, above, mirror);
  // The sun on the wavelets that face it, through whatever cloud there is.
  float facing = max(dot(n, normalize(uSunDir + eye)), 0.0);
  colour += uSunColor * (1.0 - uCover) * shaded * (1.2 * pow(facing, 380.0) + 0.16 * pow(facing, 34.0));
  // The island's lights, drawn out into streaks: each ripple mirrors a lamp from a little way off.
  vec2 reach = r.xz / max(r.y, 0.16) * 5.0;
  float lamps = 0.0;
  for (int i = 1; i <= 3; i++) {
    vec2 uv = (p + reach * float(i) * 0.9 - uLightFrame.xy) * uLightFrame.zw;
    lamps += texture2D(uLights, uv).r / float(i);
  }
  colour += uGlow * lamps * uNight * (0.25 + 0.75 * mirror) * 0.3;

  // Foam: a thin line at the seawall, along the edge of water moving over land, and on the flats.
  float white = (1.0 - smoothstep(0.0, 5.0, sea)) * (1.0 - sheet) * (0.1 + 0.2 * a.z) * min(uChop, 1.6);
  white += sheet * (1.0 - smoothstep(0.0, 0.4, depth)) * (0.25 + 0.3 * b.z);
  white += (1.0 - smoothstep(0.03, 0.3, column)) * (1.0 - sheet) * 0.22;
  // Whitecaps in a gale: thin, and torn along the wind.
  if (uDetail > 0.5) {
    float caps = wave(p + along * dot(p, along) * -0.55, 23.0, along * 0.05).z * b.z * 1.9;
    white += smoothstep(0.7, 0.98, caps) * max(uChop - 0.9, 0.0) * 0.22 * (1.0 - sheet);
  }
  vec3 foam = vec3(0.86, 0.9, 0.88) * (uAmbient * 1.6 + uSunColor * 0.3 + flashGlow(vec3(0.0, 1.0, 0.0)) * 0.3);
  colour = mix(colour, foam, clamp(white, 0.0, 0.7));

  colour = mix(colour, uFogColor, fogAmount(far));
  // Shallow water over a street lets the street show through.
  float alpha = standing * mix(1.0, mix(0.6, 0.94, smoothstep(0.0, 2.2, depth)), sheet);
  gl_FragColor = vec4(colour, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export const rainVertex = /* glsl */ `
uniform float uTime;
uniform vec3 uFall;
uniform vec3 uBox;
uniform float uLength;
uniform mat4 uRainView;
attribute float aEnd;
attribute float aSeed;
varying float vFade;
void main() {
  // Each drop falls through a box that travels with the camera, and comes round again.
  vec3 at = position + uFall * (uTime * (0.8 + 0.4 * aSeed));
  at = mod(at - cameraPosition + uBox * 0.5, uBox) - uBox * 0.5;
  float far = length(at);
  at += cameraPosition - normalize(uFall) * aEnd * uLength * (0.7 + 0.6 * aSeed);
  vFade = (1.0 - aEnd * 0.75) * smoothstep(3.0, 14.0, far) * (1.0 - smoothstep(uBox.x * 0.32, uBox.x * 0.5, far));
  // The rain's own near view: it is always close to the eye.
  gl_Position = uRainView * vec4(at, 1.0);
}`

export const rainFragment = /* glsl */ `
uniform vec3 uTint;
uniform float uRain;
varying float vFade;
void main() {
  gl_FragColor = vec4(uTint, vFade * uRain);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export const lampVertex = /* glsl */ `
uniform float uScale;
uniform float uNight;
uniform float uOut;
uniform float uHighest;
uniform float uFogDensity;
attribute float aSeed;
attribute float aReach;
attribute float aSize;
varying float vLit;
varying float vWarm;
void main() {
  vec4 at = viewMatrix * modelMatrix * vec4(position, 1.0);
  float far = -at.z;
  // A lamp is out once the county curve has taken its share, or once water has reached its ground.
  float county = 1.0 - smoothstep(aSeed - 0.015, aSeed + 0.015, uOut);
  float dry = 1.0 - smoothstep(aReach - 0.3, aReach + 0.05, uHighest);
  float wide = aSize * uScale / max(far, 1.0);
  float f = uFogDensity * far;
  vLit = county * dry * uNight * exp(-f * f) * min(1.0, wide * wide / 2.6);
  vWarm = fract(aSeed * 7.31);
  gl_PointSize = clamp(wide, 1.6, 64.0);
  gl_Position = projectionMatrix * at;
  if (vLit < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`

export const lampFragment = /* glsl */ `
varying float vLit;
varying float vWarm;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float r = length(q) * 2.0;
  float core = smoothstep(0.42, 0.0, r);
  float halo = pow(max(1.0 - r, 0.0), 2.2);
  vec3 tint = mix(vec3(1.0, 0.72, 0.4), vec3(1.0, 0.9, 0.74), vWarm);
  gl_FragColor = vec4(tint * (core * 1.5 + halo * 0.55) * vLit, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/**
 * The film of wet laid over one of the atlas's own lit materials: darker when soaked, the sky in
 * it at a glancing angle on anything that faces up, and the warmth of whatever lamps still burn.
 */
export const soakPars = /* glsl */ `
uniform float uWet;
uniform vec3 uSheen;
uniform sampler2D uLights;
uniform vec4 uLightFrame;
uniform vec3 uGlow;
uniform float uNight;
uniform float uCover;
uniform float uTime;
uniform vec2 uWind;
varying vec3 vStormWorld;
${shade}
`
export const soakFragment = /* glsl */ `
{
  vec3 stormUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float stormFlat = clamp(dot(normal, stormUp), 0.0, 1.0);
  float stormGlance = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
  outgoingLight *= (1.0 - 0.24 * uWet) * (1.0 - cloudShade(vStormWorld.xz, uWind * uTime));
  outgoingLight = mix(outgoingLight, uSheen, uWet * stormFlat * (0.05 + 0.6 * stormGlance));
  float stormLamps = texture2D(uLights, (vStormWorld.xz - uLightFrame.xy) * uLightFrame.zw).r;
  // Lamps light the ground and the foot of a wall, not the roof above them.
  float stormLow = (1.0 - smoothstep(2.5, 8.0, vStormWorld.y)) * smoothstep(-1.2, 0.3, vStormWorld.y);
  outgoingLight += diffuseColor.rgb * uGlow * stormLamps * uNight * stormLow * (0.22 + 0.78 * stormFlat);
}
`
