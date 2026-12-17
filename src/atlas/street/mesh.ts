import * as T from 'three'
import type { AtlasData } from '../geo'
import { buildings } from './fronts'
import { promenade } from './promenade'
import type { Model, Letters } from './parts'

// One shared text atlas. Source photographs never become web textures.
function lettering(signs: Letters[]) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 2 ** Math.ceil(Math.log2(signs.length * 64))
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const verts: number[] = [],
    uv: number[] = []
  signs.forEach(({ corners, text, color }, i) => {
    ctx.fillStyle = color
    ctx.font = (text.includes('P A L M') ? '500' : 'bold') + ' 62px Arial, sans-serif'
    ctx.save()
    ctx.translate(512, i * 64 + 32)
    ctx.scale(990 / ctx.measureText(text).width, 1)
    ctx.fillText(text, 0, 2)
    ctx.restore()
    for (const k of [0, 1, 2, 0, 2, 3]) {
      verts.push(...corners[k])
      uv.push(k === 1 || k === 2 ? 1 : 0, 1 - (64 * (i + (k < 2 ? 1 : 0))) / canvas.height)
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ map, side: T.DoubleSide, transparent: true, depthWrite: false }),
  )
}

// Triangles for one set of parts, with the picking id of each triangle.
function triangles(parts: Model) {
  const positions: number[] = [],
    shades: number[] = [],
    ids: number[] = [],
    palette = new Map<string, T.Color>()
  for (const { faces, id } of parts)
    for (const [color, a, b, c, d] of faces) {
      let tint = palette.get(color)
      if (!tint) palette.set(color, (tint = new T.Color(color)))
      positions.push(...a, ...b, ...c)
      ids.push(id)
      if (d) {
        positions.push(...a, ...c, ...d)
        ids.push(id)
      }
      for (let i = 0; i < (d ? 6 : 3); i++) shades.push(tint.r, tint.g, tint.b)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  geo.computeVertexNormals()
  return { geo, ids }
}

/**
 * The street for one year. `pick` lists the meshes a click may land on.
 * Buildings of unknown form are a separate see-through mesh, so they never read as surveyed.
 */
export function streetMesh(data: AtlasData, year: number) {
  const parts: Model = []
  const drawn = buildings(parts, year, data.buildings)
  promenade(parts, year)
  const { geo, ids } = triangles(parts.filter((p) => !p.ghost))
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  // Use the scene position so grain stays anchored as the camera turns.
  // A narrow reflection band gives the glazing a horizon without borrowing imagery.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 surfacePoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nsurfacePoint=position;',
      )
    shader.fragmentShader =
      `
   varying vec3 surfacePoint;
   float fleck(vec3 p) {
     vec3 v=fract(p*.1031);
     v+=dot(v,v.yzx+33.33);
     return fract((v.x+v.y)*v.z);
   }
   ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec3 p=surfacePoint;
   vec3 pigment=diffuseColor.rgb;
   float grain=fleck(floor(p*64.0))-.5;
   float nearView=1.0-smoothstep(35.0,95.0,distance(cameraPosition,p));
   if(nearView>0.0){
     if(p.y<.94){
       diffuseColor.rgb*=1.0+nearView*(.26*grain+.055*(fleck(floor(p*3.0))-.5));
     } else if (distance(pigment,vec3(.02217,.05127,.06301))<.002 ||
                 distance(pigment,vec3(.0356,.0742,.0865))<.002) {
       vec3 ray=normalize(p-cameraPosition);
       float band=smoothstep(-.06,.07,ray.y);
       float ridge=.102+.025*sin(p.x*1.74+p.z*.58);
       float sky=smoothstep(ridge-.01,ridge+.02,ray.y);
       vec3 reflection=mix(vec3(.066,.085,.091),vec3(.008,.017,.019),band)+sky*vec3(.052,.091,.11);
       diffuseColor.rgb=mix(pigment,reflection,.86*nearView);
     } else {
       diffuseColor.rgb*=1.0+grain*.055*nearView;
     }
   }
   `,
      )
  }
  const mesh = new T.Mesh(geo, material)
  mesh.userData.ids = ids
  mesh.castShadow = mesh.receiveShadow = true
  const signs = parts.flatMap((p) => p.signs)
  if (signs.length) mesh.add(lettering(signs))
  const unknown = triangles(parts.filter((p) => p.ghost))
  const ghost = new T.Mesh(
    unknown.geo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: 0.5, depthWrite: false }),
  )
  ghost.userData.ids = unknown.ids
  ghost.renderOrder = 2
  const group = new T.Group()
  group.add(mesh, ghost)
  return { group, pick: [mesh, ghost], drawn, year }
}
