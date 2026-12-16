import spatial from '@/content/spatial.generated.json'
import { local, type Point } from './geo'
import { Surface } from './geometry'
export function historicalLayers() {
  return spatial.layers.map((layer) => {
    const surface = new Surface()
    const ring = layer.points.map((pair) => local(pair as Point))
    const plan = layer.id === 'young-1927-plan-outline'
    if (!plan) surface.solid(ring, -4, 0.5, '#bdc991', '#ddd9b9')
    surface.strip(ring, plan ? 22 : 10, 1, plan ? '#b84928' : '#fff5d1')
    const mesh = surface.mesh()
    mesh.visible = false
    return { mesh, plan, from: layer.start, until: layer.end }
  })
}
