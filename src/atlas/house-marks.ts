// Ground marks for the D. P. Davis and Davis-era houses layer on /explore. Each house is a ring on
// the ground at its parcel centre, under the pin that names it. A house that is gone by the year
// shown keeps a dashed "ghost" ring the size of the centre's uncertainty (about 15 m), so a reader
// sees where it stood. Research has no lot outlines, so none is drawn: the ring says "about here".
import * as T from 'three'
import { local, type Point } from './geo'

export type HouseMark = {
  slug: string
  point: Point
  tier: 1 | 2 | 3
  state: 'standing' | 'demolished' | 'demolished_unconfirmed'
  selected: boolean
}
/** Ring colours by tier, and the colour of loss. They follow the pins and the /houses badges. */
export const markColours = { 1: '#b8892b', 2: '#2b6a66', 3: '#7d8580', lost: '#9b3d27' } as const

function ring(radius: number, width: number, colour: string, opacity: number, dashes = 0) {
  const group = new T.Group()
  const material = new T.MeshBasicMaterial({
    color: colour,
    transparent: true,
    opacity,
    side: T.DoubleSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
  })
  const arcs = dashes || 1
  const span = (Math.PI * 2) / arcs
  for (let i = 0; i < arcs; i++) {
    const geometry = new T.RingGeometry(radius - width, radius, dashes ? 8 : 64, 1, i * span, dashes ? span * 0.55 : span)
    const mesh = new T.Mesh(geometry, material)
    mesh.rotation.x = -Math.PI / 2
    mesh.renderOrder = 18
    group.add(mesh)
  }
  return group
}
function disc(radius: number, colour: string, opacity: number) {
  const mesh = new T.Mesh(
    new T.CircleGeometry(radius, 48),
    new T.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthTest: false, depthWrite: false, fog: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = 17
  return mesh
}

/** The rings of every house shown, as one group to add to the scene and dispose of together. */
export function houseMarks(marks: HouseMark[], uncertainty = 15) {
  const group = new T.Group()
  group.name = 'houseMarks'
  for (const m of marks) {
    const [x, z] = local(m.point)
    const one = new T.Group()
    const lost = m.state !== 'standing'
    if (lost) {
      // The ghost lot: a dashed ring and a faint wash where the house stood.
      one.add(disc(uncertainty, markColours.lost, m.state === 'demolished' ? 0.12 : 0.06))
      one.add(ring(uncertainty, 1.6, markColours.lost, m.state === 'demolished' ? 0.9 : 0.55, 18))
    } else if (m.tier === 3) one.add(ring(7, 1.1, markColours[3], 0.7, 12))
    else one.add(ring(9, 2, markColours[m.tier], 0.95))
    if (m.selected) one.add(ring(uncertainty + 6, 1.4, lost ? markColours.lost : markColours[m.tier], 0.9))
    one.position.set(x, 0.6, z)
    one.userData.slug = m.slug
    group.add(one)
  }
  return group
}

export function disposeMarks(group: T.Object3D) {
  group.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose()
      ;(o.material as T.Material).dispose()
    }
  })
}
