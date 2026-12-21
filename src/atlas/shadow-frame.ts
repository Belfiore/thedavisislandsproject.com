// What ground the sun's shadow map covers, and when a map already drawn can serve another
// frame. Pure: the scene asks, and draws the map again only when the answer is no.
//
// The map is the most costly thing redrawn when the view moves: every building and tree is
// drawn a second time from the sun. While the map is dragged or zoomed it is therefore drawn a
// little wider than the view needs and kept for as long as the view stays inside it, and when
// the view comes to rest it is drawn once more, as tight as before. A shadow is a little softer
// while the map moves and exactly as it was once it stops.

/** The half-width of the map for a view, in steps, so that zooming does not make shadow edges swim. */
export const stepped = (wanted: number) => Math.pow(2, Math.ceil(Math.log2(wanted) * 3) / 3)
/** How much wider than the view the map is drawn while the view is moving. */
export const margin = 1.6
/** A kept map is let go once it is this many times wider than a tight one would be: its shadows would be too coarse. */
export const coarsest = 3.3

/** A map as drawn: its middle along the light's two axes, in metres, and its half-width. */
export type Cast = { across: number; upward: number; extent: number }

/** The half-width to draw for a view whose ground reaches `span` metres from its middle. */
export const extentFor = (span: number, moving: boolean, most = 3300) => stepped(Math.min(most, span * 1.08) * (moving ? margin : 1))

/** True when the map last drawn still holds the whole view, and is not too coarse for it. */
export function covers(drawn: Cast | undefined, across: number, upward: number, span: number) {
  if (!drawn || !(drawn.extent > 0)) return false
  const reach = span * 1.08
  if (Math.abs(across - drawn.across) + reach > drawn.extent || Math.abs(upward - drawn.upward) + reach > drawn.extent) return false
  return drawn.extent <= stepped(reach) * coarsest
}
