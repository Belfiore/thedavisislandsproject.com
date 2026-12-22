// The swimmer drawn on the 1926 map: a few plain shapes, lying on the water, in the atlas's manner.
// Generic: no likeness, no costume of a named meet. She faces +x.
import * as T from 'three'
import { figureLong } from './wainwright'

const skin = '#e2b892'
const suit = '#f4efe4'
const cap = '#b9553c'

function box(w: number, h: number, d: number, colour: string, x: number, y: number, z: number) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color: colour }))
  mesh.position.set(x, y, z)
  mesh.castShadow = false
  mesh.receiveShadow = false
  return mesh
}

/** A figure about `figureLong` metres long, lying face down, arms forward. */
export function swimFigure() {
  const group = new T.Group()
  group.name = 'wainwright'
  group.add(
    box(1.35, 0.28, 0.48, suit, 0.05, 0.16, 0),
    box(0.32, 0.24, 0.26, skin, 0.82, 0.18, 0),
    box(0.7, 0.12, 0.14, skin, 1.12, 0.14, -0.2),
    box(0.7, 0.12, 0.14, skin, 1.12, 0.14, 0.2),
    box(0.82, 0.14, 0.16, suit, -0.82, 0.14, -0.12),
    box(0.82, 0.14, 0.16, suit, -0.82, 0.14, 0.12),
    box(0.26, 0.14, 0.28, cap, 0.8, 0.32, 0),
  )
  group.userData.long = figureLong
  return group
}

export function disposeSwim(group: T.Group) {
  group.traverse((o) => {
    const mesh = o as T.Mesh
    mesh.geometry?.dispose()
    const material = mesh.material
    if (Array.isArray(material)) material.forEach((m) => m.dispose())
    else material?.dispose()
  })
}
