// How far a building's outline stands from the roof the lidar found over it. The City drew its outlines on a
// photograph taken from an aeroplane, where a tall house leans away from the middle of the picture, so an outline can
// have the right shape and lie a metre or more to one side. The walls are drawn under the roof, and the record keeps
// its outline as it was drawn.
//
// Everything here is in centimetres, east and south.

const spot = (rings, step, west, north, wide, deep) => {
  const cells = new Uint8Array(wide * deep)
  for (const ring of rings) {
    for (let j = 0; j < deep; j++) {
      const z = north + (j + 0.5) * step
      const at = []
      for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
        const [ax, az] = ring[k],
          [bx, bz] = ring[i]
        if (az > z !== bz > z) at.push(ax + ((z - az) / (bz - az)) * (bx - ax))
      }
      at.sort((a, b) => a - b)
      for (let n = 0; n + 1 < at.length; n += 2)
        for (let i = Math.max(0, Math.ceil((at[n] - west) / step - 0.5)); i < wide && west + (i + 0.5) * step < at[n + 1]; i++) cells[j * wide + i] = 1
    }
  }
  return cells
}
/** The share the two have in common of all that either covers, with the outline moved by so many cells. */
const shared = (roof, plan, by) => {
  let both = 0
  for (const cell of plan.own) both += roof.cells[cell + by]
  return both / (roof.own.length + plan.own.length - both || 1)
}
/** The least a shift must better the fit by, and the least shift worth making. */
const [better, least] = [0.02, 20]
/** Past the way a building can lean, up to twice as far: by how much more the two must have in common, and how much in all. */
const [surely, wholly] = [0.12, 0.7]

/**
 * `faces` are the outer rings of the roof and `outline` the building's own, as [[x, z], ...], and `high` the height of
 * the roof. Nothing where they already agree. One that would have to move farther than a building of that height can
 * lean in a photograph is moved only if it then fits its roof far better, for the City drew some three or four meters off;
 * otherwise the outline is of something else.
 */
export function leaning(faces, outline, high) {
  const most = 120 + high * 0.15
  const [near, wide] = [most, most * 2].map((within) => laid(faces, outline, within))
  const usual = near.fit - near.from >= better && near.fit > 0.6 && near.far >= least && near.far <= most
  if (wide.far > most && wide.fit >= wholly && wide.fit - (usual ? near.fit : near.from) >= surely) return wide.best
  return usual ? near.best : undefined
}
/** Where within so many centimetres of its place an outline fits the roof best, how well it does there and how well where it was drawn. */
function laid(faces, outline, most) {
  const all = [...faces.flat(), ...outline]
  const reach = most + 100
  const [west, north] = [0, 1].map((k) => Math.min(...all.map((p) => p[k])) - reach)
  const [east, south] = [0, 1].map((k) => Math.max(...all.map((p) => p[k])) + reach)
  let best = [0, 0]
  let from,
    fit = 0
  // A large roof is looked at in larger squares, so that none takes long.
  const fine = Math.max(20, Math.round(Math.sqrt(((east - west) * (south - north)) / 12000)))
  for (const [step, turns] of [[fine * 3, Math.ceil(most / fine / 3)], [fine, 2]]) {
    const [wide, deep] = [Math.ceil((east - west) / step), Math.ceil((south - north) / step)]
    const [roof, plan] = [faces, [outline]].map((rings) => {
      const cells = spot(rings, step, west, north, wide, deep)
      return { cells, own: Array.from(cells.keys()).filter((i) => cells[i]) }
    })
    const mid = best.map((v) => Math.round(v / step))
    from = shared(roof, plan, 0)
    fit = -1
    for (let di = mid[0] - turns; di <= mid[0] + turns; di++)
      for (let dj = mid[1] - turns; dj <= mid[1] + turns; dj++) {
        // Of two places as good, the nearer to where it was drawn.
        const as = shared(roof, plan, dj * wide + di) - 0.00012 * Math.hypot(di, dj) * step
        if (as > fit) (fit = as), (best = [di * step, dj * step])
      }
  }
  return { best, fit, from, far: Math.hypot(...best) }
}
