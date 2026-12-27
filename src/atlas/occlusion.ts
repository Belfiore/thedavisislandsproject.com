// Ambient occlusion for the street-level view: corners, recesses, door reveals and the ground
// under canopies read a little darker, as they do in daylight. A screen effect, not a record.
import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

/** The reach of the shading in metres: about a doorway's width. */
export const reach = 1.1
export function occlusion(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera) {
  const size = renderer.getDrawingBufferSize(new T.Vector2())
  // Four samples to the pixel keep the edges as smooth as the plain renderer's.
  const composer = new EffectComposer(renderer, new T.WebGLRenderTarget(size.x, size.y, { samples: 4, type: T.HalfFloatType }))
  const shade = new GTAOPass(scene, camera, size.x, size.y)
  shade.updateGtaoMaterial({ radius: reach, distanceExponent: 1.5, thickness: 1, scale: 1.1, samples: 12, screenSpaceRadius: false })
  shade.blendIntensity = 0.8
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(shade)
  composer.addPass(new OutputPass())
  return {
    /**
     * Draws the street. Without `corners` the shading is left out and the picture is otherwise the same: it goes through
     * the same passes into the same target, so no shader is made for it and nothing else about it changes.
     */
    render(corners = true) {
      shade.enabled = corners
      composer.render()
    },
    /** Calls `ready` with the renderer set to what the scene is drawn into here, which has shaders of its own. */
    before(ready: () => void) {
      renderer.setRenderTarget(composer.readBuffer)
      ready()
      renderer.setRenderTarget(null)
    },
    resize(width: number, height: number, ratio: number) {
      composer.setPixelRatio(ratio)
      composer.setSize(width, height)
    },
    dispose() {
      shade.dispose()
      composer.dispose()
    },
  }
}
