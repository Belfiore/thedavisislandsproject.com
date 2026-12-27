// What an outbuilding is painted. No picture shows the walls of most sheds, garages and pool houses, and each had a
// default of its own: an orange box beside a pale gray house. A builder paints them as he paints the house, so where
// nothing shows the walls they take the tone of the nearest house of the yard. It stays marked as a guess.

/** How far from a house its outbuildings stand at most, in meters: beyond this the nearest house may well be a neighbor's. */
const yard = 14
const homes = ['house', 'duplex', 'townhouse', 'apartments', 'condo']
const metres = ([lon, lat]) => [(lon + 82.458) * 98432.57, (27.922 - lat) * 110818.18]
/** How far a point stands from the nearest side of a ring. */
const off = ([x, z], ring) => {
  let least = Infinity
  for (let i = 1; i < ring.length; i++) {
    const [[ax, az], [bx, bz]] = [ring[i - 1], ring[i]]
    const [dx, dz] = [bx - ax, bz - az]
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    least = Math.min(least, Math.hypot(x - ax - dx * k, z - az - dz * k))
  }
  return least
}
/** How far apart two outlines are at their nearest. */
const apart = (one, other) => Math.min(...one.map((p) => off(p, other)), ...other.map((p) => off(p, one)))

/** Whether nobody has seen the walls of a building that has some. */
const unseen = ({ open, look }) => !open && !!look && !look.shot && (!look.wall || !!look.guess?.includes('wall'))

/** Gives every outbuilding whose walls no one has seen those of its house. `list` is of compiled buildings; returns how many were painted. */
export function painted(list) {
  const placed = list.filter((b) => homes.includes(b.look?.use) && b.look.wall && !b.open).map((b) => ({ look: b.look, ring: b.ring.map(metres) }))
  let n = 0
  for (const b of list) {
    if (b.look?.use !== 'outbuilding' || !unseen(b)) continue
    const ring = b.ring.map(metres)
    const [x, z] = ring[0]
    let best
    for (const home of placed) {
      if (Math.abs(home.ring[0][0] - x) > 80 || Math.abs(home.ring[0][1] - z) > 80) continue
      const far = apart(ring, home.ring)
      if (far <= yard && (!best || far < best.far)) best = { far, look: home.look }
    }
    if (!best) continue
    const { wall, made, shot } = best.look
    delete b.look.made
    // A color read off a photograph of the house is brought up to daylight as the house's own is.
    Object.assign(b.look, { wall, ...(made ? { made } : {}), ...(shot ? { shot } : {}), guess: [...new Set([...(b.look.guess ?? []), 'wall', ...(made ? ['made'] : [])])] })
    n++
  }
  return n
}
