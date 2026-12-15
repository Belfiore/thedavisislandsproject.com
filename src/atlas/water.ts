import * as T from 'three'

// Static world-space ripples keep the bay still when the camera stops.
export function baySurface() {
  const plane = new T.PlaneGeometry(75000, 75000)
  const material = new T.ShaderMaterial({
    vertexShader: `
 varying vec2 p;
 void main(){p=position.xy;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
 `,
    fragmentShader: `
 varying vec2 p;
 float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float noise(vec2 p){vec2 f=fract(p);vec2 i=floor(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 float a=noise(.0011*p)+.3*noise(.004*p)+.13*noise(.012*p);
 float r=noise(vec2(.04,.15)*p+noise(.023*p)*3.);
 float v=0.08*r+0.5*smoothstep(.86,1.,r);
 vec3 sea=mix(vec3(.061,.25,.30),vec3(.21,.56,.52),a*.74);
 gl_FragColor=vec4(sea+v*vec3(.50,.6,.51),1.);
 #include <colorspace_fragment>
 }
 `,
  })
  const mesh = new T.Mesh(plane, material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = -2.5
  return mesh
}
