// Shared drawing for today's south end and airport: boxes, slabs, posts and paint, batched into
// one mesh. Present day only. Coordinates are scene metres: x east, y up, z south.
import * as T from 'three'

export type XY = [number, number]
type V = [number, number, number]

export class Kit {
  positions: number[] = []
  colours: number[] = []
  tri(a: V, b: V, c: V, hex: string) {
    const col = new T.Color(hex)
    this.positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) this.colours.push(col.r, col.g, col.b)
  }
  quad(a: V, b: V, c: V, d: V, hex: string) {
    this.tri(a, b, c, hex)
    this.tri(a, c, d, hex)
  }
  box(x: number, z: number, y0: number, y1: number, w: number, d: number, hex: string, turn = 0) {
    const c = Math.cos(turn),
      s = Math.sin(turn)
    const p = (dx: number, dz: number, y: number): V => [x + dx * c - dz * s, y, z + dx * s + dz * c]
    const hw = w / 2,
      hd = d / 2
    this.quad(p(-hw, -hd, y1), p(hw, -hd, y1), p(hw, hd, y1), p(-hw, hd, y1), hex)
    this.quad(p(-hw, -hd, y0), p(-hw, hd, y0), p(hw, hd, y0), p(hw, -hd, y0), hex)
    this.quad(p(-hw, -hd, y0), p(hw, -hd, y0), p(hw, -hd, y1), p(-hw, -hd, y1), hex)
    this.quad(p(hw, hd, y0), p(-hw, hd, y0), p(-hw, hd, y1), p(hw, hd, y1), hex)
    this.quad(p(hw, -hd, y0), p(hw, hd, y0), p(hw, hd, y1), p(hw, -hd, y1), hex)
    this.quad(p(-hw, hd, y0), p(-hw, -hd, y0), p(-hw, -hd, y1), p(-hw, hd, y1), hex)
  }
  slab(ring: XY[], y: number, hex: string) {
    const contour = ring.map(([x, z]) => new T.Vector2(x, -z))
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(contour, [])) this.tri([ring[i][0], y, ring[i][1]], [ring[j][0], y, ring[j][1]], [ring[k][0], y, ring[k][1]], hex)
  }
  post(x: number, z: number, y0: number, y1: number, r: number, hex: string, sides = 6) {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2,
        b = ((i + 1) / sides) * Math.PI * 2
      const p = (ang: number, y: number): V => [x + Math.cos(ang) * r, y, z + Math.sin(ang) * r]
      this.quad(p(a, y0), p(b, y0), p(b, y1), p(a, y1), hex)
    }
  }
  ribbon(line: XY[], half: number, y: number, hex: string) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1],
        [bx, bz] = line[i]
      const long = Math.hypot(bx - ax, bz - az) || 1
      const nx = ((bz - az) / long) * half,
        nz = (-(bx - ax) / long) * half
      this.quad([ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], [ax - nx, y, az - nz], hex)
    }
  }
  mesh(name: string) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
    mesh.castShadow = mesh.receiveShadow = true
    mesh.raycast = () => {}
    mesh.name = name
    return mesh
  }
}

export const lawn = 0.5
