// The geometry of the shared photo viewer, kept pure so it can be tested without a browser.
//
// The stage is the box the picture may use. At scale 1 the picture is fitted inside it ("contain")
// and centred: that fitted rectangle is the base. Zoom is a transform on the base, with its origin at
// the base's top-left corner: a point (u, v) of the base appears at
//   stage x = base.left + view.x + view.s * u
//   stage y = base.top  + view.y + view.s * v
export type Size = { w: number; h: number }
export type Base = { left: number; top: number; w: number; h: number }
export type View = { s: number; x: number; y: number }
/** Where the reader last zoomed or pressed: the pan follows the pointer away from this point. */
export type Anchor = { px: number; py: number; x: number; y: number }

export const MIN_SCALE = 1
export const MAX_SCALE = 4
/** A click, a double tap or the Enlarge button zooms to this. */
export const CLICK_SCALE = 2.5
export const IDENTITY: View = { s: 1, x: 0, y: 0 }

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** The largest rectangle of the picture's shape that fits the stage, centred. Nothing is cut off. */
export function fit(natural: Size, stage: Size): Base {
  if (natural.w <= 0 || natural.h <= 0 || stage.w <= 0 || stage.h <= 0)
    return { left: 0, top: 0, w: 0, h: 0 }
  const k = Math.min(stage.w / natural.w, stage.h / natural.h)
  const w = natural.w * k
  const h = natural.h * k
  return { left: (stage.w - w) / 2, top: (stage.h - h) / 2, w, h }
}

/** The allowed translations on one axis: the picture's edges never leave a gap. */
function range(baseStart: number, baseLength: number, stageLength: number, s: number) {
  const length = s * baseLength
  // Smaller than the stage on this axis: centred, no movement.
  if (length <= stageLength) {
    const centred = (stageLength - length) / 2 - baseStart
    return [centred, centred] as const
  }
  // Larger: its near edge at or before the stage's, its far edge at or after.
  return [stageLength - length - baseStart, -baseStart] as const
}

export function bounds(base: Base, stage: Size, s: number) {
  const [xMin, xMax] = range(base.left, base.w, stage.w, s)
  const [yMin, yMax] = range(base.top, base.h, stage.h, s)
  return { xMin, xMax, yMin, yMax }
}

/** The nearest view whose scale is within 1x to 4x and whose edges leave no gap. */
export function clampView(view: View, base: Base, stage: Size): View {
  const s = clamp(view.s, MIN_SCALE, MAX_SCALE)
  if (s <= MIN_SCALE + 1e-3) return { ...IDENTITY }
  const b = bounds(base, stage, s)
  return { s, x: clamp(view.x, b.xMin, b.xMax), y: clamp(view.y, b.yMin, b.yMax) }
}

/** Zoom to scale `s` keeping the picture point under stage point (px, py) where it is. */
export function zoomAround(view: View, base: Base, stage: Size, s: number, px: number, py: number): View {
  const u = (px - base.left - view.x) / view.s
  const v = (py - base.top - view.y) / view.s
  return clampView({ s, x: px - base.left - s * u, y: py - base.top - s * v }, base, stage)
}

/** One axis of the pointer-following pan. */
function follow(p: number, anchorP: number, anchorT: number, stageLength: number, tMin: number, tMax: number) {
  if (tMin === tMax) return tMin
  if (p >= anchorP) {
    const room = stageLength - anchorP
    const t = room > 0 ? clamp((p - anchorP) / room, 0, 1) : 1
    return anchorT + t * (tMin - anchorT)
  }
  const room = anchorP
  const t = room > 0 ? clamp((anchorP - p) / room, 0, 1) : 1
  return anchorT + t * (tMax - anchorT)
}

/**
 * The pan while zoomed, as the mouse moves. At the anchor the view is exactly as zoomed, so the
 * point that was clicked stays under the pointer. Moving towards any stage edge slides the picture
 * smoothly until that edge of the picture meets the stage's edge, and never past it.
 */
export function followPan(anchor: Anchor, base: Base, stage: Size, s: number, px: number, py: number): View {
  const b = bounds(base, stage, s)
  const ax = clamp(anchor.x, b.xMin, b.xMax)
  const ay = clamp(anchor.y, b.yMin, b.yMax)
  return {
    s,
    x: follow(px, anchor.px, ax, stage.w, b.xMin, b.xMax),
    y: follow(py, anchor.py, ay, stage.h, b.yMin, b.yMax),
  }
}

/** The picture point (0 to 1 across, 0 to 1 down) shown at stage point (px, py). */
export function pointAt(view: View, base: Base, px: number, py: number) {
  return {
    u: (px - base.left - view.x) / (view.s * base.w),
    v: (py - base.top - view.y) / (view.s * base.h),
  }
}

/** A wheel or trackpad-pinch step, as a scale factor. Pinches arrive as ctrl+wheel with small deltas. */
export function wheelFactor(deltaY: number, deltaMode: number, pinch: boolean) {
  const lines = deltaMode === 1 ? 16 : deltaMode === 2 ? 400 : 1
  const k = pinch ? 0.01 : 0.0022
  return Math.exp(-clamp(deltaY * lines, -120, 120) * k)
}
