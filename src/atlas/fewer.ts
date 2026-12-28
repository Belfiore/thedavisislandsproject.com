/**
 * A picture drawn with fewer pixels, on a canvas that stays the size it is.
 *
 * While the map moves on a card that cannot draw every pixel in time, it is drawn with fewer (governor.ts), and whole
 * again when it comes to rest. That was done by making the canvas smaller and larger: at the first frame of every drag,
 * at the frame it ended in, and twice for every notch of a wheel. A canvas that changes size is given new memory on the
 * card for its picture, its depths and its samples, and the frame that asks for it is late: on the machines that were
 * slow already, every move began with a frame of two or three.
 *
 * Here the canvas keeps its size. The scene is drawn into its lower left corner, as many pixels as the scale allows;
 * the corner is copied into a sheet of that size; and the sheet is drawn over the whole canvas, stretched, as the browser
 * stretched the smaller canvas. The colours are copied as they stand, so the picture is the one the smaller canvas
 * showed. A sheet is kept for each size asked for, a handful, so that a change of scale asks the card for nothing new.
 *
 * A picture at rest is not drawn this way: it is drawn straight to the canvas, whole, as it always was.
 */
import * as T from 'three'

export function fewer(renderer: T.WebGLRenderer) {
  const sheets = new Map<string, T.FramebufferTexture>()
  const material = new T.ShaderMaterial({
    uniforms: { sheet: { value: null as T.Texture | null } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D sheet; varying vec2 at; void main() { gl_FragColor = texture2D(sheet, at); }',
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  })
  // One triangle that covers the canvas.
  const cover = new T.BufferGeometry()
  cover.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  cover.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
  const mesh = new T.Mesh(cover, material)
  mesh.frustumCulled = false
  const stage = new T.Scene()
  stage.add(mesh)
  const eye = new T.Camera()
  const size = new T.Vector2(),
    corner = new T.Vector2()
  return {
    /** Draws `scene` with `part` of the canvas's pixels each way, 0 to 1, over the whole canvas. */
    draw(scene: T.Scene, camera: T.Camera, part: number) {
      renderer.getSize(size)
      const ratio = renderer.getPixelRatio()
      const [wide, tall] = [Math.max(1, Math.round(size.x * ratio * part)), Math.max(1, Math.round(size.y * ratio * part))]
      renderer.setViewport(0, 0, wide / ratio, tall / ratio)
      renderer.render(scene, camera)
      const key = wide + 'x' + tall
      let sheet = sheets.get(key)
      if (!sheet) {
        // A window that is being resized asks for a new size at every step: the old ones are let go.
        if (sheets.size >= 8) {
          for (const old of sheets.values()) old.dispose()
          sheets.clear()
        }
        sheet = new T.FramebufferTexture(wide, tall)
        sheet.magFilter = sheet.minFilter = T.LinearFilter
        sheets.set(key, sheet)
      }
      renderer.copyFramebufferToTexture(sheet, corner)
      renderer.setViewport(0, 0, size.x, size.y)
      material.uniforms.sheet.value = sheet
      // Every pixel is drawn over, so nothing is cleared first.
      const clears = renderer.autoClear
      renderer.autoClear = false
      renderer.render(stage, eye)
      renderer.autoClear = clears
    },
    dispose() {
      for (const sheet of sheets.values()) sheet.dispose()
      sheets.clear()
      material.dispose()
      cover.dispose()
    },
  }
}
