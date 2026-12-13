import * as T from 'three'
import {mobileGPU} from './device'

// Studio strips and neon street lights form a shared lighting probe for
// reflective metal. This stays still in world space as the suit turns.
export function probe(){
 const w=mobileGPU?256:512,h=w/2
 const data=new Uint16Array(w*h*4)
 let seed=59
 const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
 for(let x=0;x<w;x++){
  const u=x/w
  const windows=rand()**3
  for(let y=0;y<h;y++){
   const v=y/h
   const horizon=Math.exp(-Math.abs(v-.52)*12)
   const row=windows*horizon*(1+(y%3===0?2:0))
   const overhead=v>.68&&v<.83&&((u+.032)%.25)<.16?1.8:0
   const pale=v>.46&&v<.69&&Math.abs(u-.182)<.036?5.5:0
   const blue=v>.37&&v<.79&&Math.abs(u-.73)<.052?6:0
   const copper=v>.24&&v<.65&&Math.abs(u-.42)<.035?5:0
   const strip=Math.abs(v-.54)<.008?.82:0
   const l=overhead+pale+row+strip
   const i=(y*w+x)*4
   data[i]=T.DataUtils.toHalfFloat(.021+v*.07+.6*l+.04*blue+copper)
   data[i+1]=T.DataUtils.toHalfFloat(.034+v*.12+.81*l+.52*blue+.28*copper)
   data[i+2]=T.DataUtils.toHalfFloat(.07+v*.2+l+blue+.055*copper)
   data[i+3]=T.DataUtils.toHalfFloat(1)
  }
 }
 const env=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
 env.mapping=T.EquirectangularReflectionMapping
 env.needsUpdate=true
 return env
}

function surfaceTexture(){
 const n=256,values=new Uint8Array(n*n*4)
 let seed=1
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const mix=(a,b,t)=>a+(b-a)*t
 const noise=new Float32Array(n*n)
 for(const period of [32,16,8,4,2]){
  const grid=Float32Array.from({length:n*n},rand)
  for(let x=0;x<n;x++)for(let y=0;y<n;y++){
   const u=x%period,v=y%period
   const x0=x-u,x1=(x0+period)%n,y0=(y-v)*n,y1=((y-v+period)%n)*n
   const a=mix(grid[x0+y0],grid[x1+y0],u/period)
   const b=mix(grid[x0+y1],grid[x1+y1],u/period)
   noise[y*n+x]+=(mix(a,b,v/period)-.5)*Math.sqrt(period)*.093
  }
 }
 for(let i=0;i<n*n;i++){
  const x=i%n,y=Math.floor(i/n)
  values[i*4]=T.MathUtils.clamp(127+noise[i]*211,0,255)
  values[i*4+1]=rand()*255
  values[i*4+2]=T.MathUtils.clamp(127+(noise[y*n+(x+1)%n]-noise[i])*950,0,255)
  values[i*4+3]=T.MathUtils.clamp(127+(noise[((y+1)%n)*n+x]-noise[i])*950,0,255)
 }
 const tex=new T.DataTexture(values,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true
 tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.needsUpdate=true
 return tex
}

function wetFloor(mesh,values){
 mesh.material=mesh.material.clone()
 mesh.material.customProgramCacheKey=()=> 'WetPavement'
 mesh.material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,values)
  shader.vertexShader='varying vec3 streetPos;\n'+shader.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\nstreetPos=(modelMatrix*vec4(transformed,1.)).xyz;')
  shader.fragmentShader=`
    uniform mat4 reflectionMatrix;
    uniform sampler2D reflectedCity, grainTex;
    uniform bool useMirror;
    varying vec3 streetPos;
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(abs(streetPos.y)<.019){
      vec2 plane=streetPos.xz;
      vec4 noise=texture2D(grainTex,plane*.054);
      vec4 grain=texture2D(grainTex,plane*.44);
      float wet=clamp(.12+smoothstep(.39,.8,noise.r+.22*(grain.r-.5)),0.,1.);
      vec3 eye=normalize(cameraPosition-streetPos);
      vec3 warp=normalize(vec3(noise.b-.5,12.,noise.a-.5));
      vec3 spec=reflect(-eye,warp);
      float incidence=pow(max(0.,1.-eye.y),3.);
      outgoingLight*=.89-.38*wet+.34*(grain.g-.5)+.19*(grain.r-.5);
      // Damp stone and small broken puddles reflect the waterfront.
      vec3 city=vec3(.05,.135,.245)*(.35+noise.r);
      if(useMirror){
        vec4 p=reflectionMatrix*vec4(streetPos.x,-2.-streetPos.y,streetPos.z,1.);
        vec2 suv=p.xy/max(.01,p.w)+(noise.ba-.5)*.018+(grain.ba-.5)*.025;
        float edge=min(min(suv.x,1.-suv.x),min(suv.y,1.-suv.y));
        vec3 image=textureLod(reflectedCity,suv,2.5-1.85*wet).rgb;
        city=mix(city,image,smoothstep(.005,.069,edge)*step(0.,p.w));
      }
      float moon=max(dot(spec,normalize(vec3(.69,.67,-.26))),0.);
      city+=vec3(.42,.7,.94)*pow(moon,72.);
      outgoingLight+=city*(.085+.54*incidence)*(.12+wet);
    }
    #include <opaque_fragment>
  `)
 }
}

// The water and damp pavement share one reduced-resolution mirror camera.
// Its oblique near plane rejects the underside of the city (Lengyel).
export function makeReflections(renderer,scene,harbour){
 const reflection=new T.WebGLRenderTarget(1,1,{
  colorSpace:T.SRGBColorSpace,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
 })
 const virtual=new T.PerspectiveCamera(),matrix=new T.Matrix4()
 const normal=new T.Vector3(0,1,0),dir=new T.Vector3(),plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4()
 const uniforms={
  reflectionMatrix:{value:matrix},reflectedCity:{value:null},useMirror:{value:false},grainTex:{value:surfaceTexture()}
 }
 const roads=[]
 scene.traverse(o=>{
  if(!o.isMesh||!o.userData.ground)return
  roads.push(o)
  wetFloor(o,uniforms)
 })
 let active=false
 return function(camera,high){
  if(!high||!harbour.sea||camera.position.y<=.06){
   if(active){
    harbour.setReflection(null)
    uniforms.useMirror.value=false
    uniforms.reflectedCity.value=null
    active=false
   }
   return
  }
  const limit=mobileGPU?480:790
  reflection.setSize(Math.round(limit*Math.min(1,camera.aspect)),Math.round(limit*Math.min(1,1/camera.aspect)))
  virtual.position.copy(camera.position)
  virtual.position.y=-2-camera.position.y
  virtual.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
  virtual.lookAt(camera.getWorldDirection(dir).reflect(normal).add(virtual.position))
  virtual.far=camera.far
  virtual.updateMatrixWorld()
  virtual.projectionMatrix.copy(camera.projectionMatrix)
  matrix.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
  matrix.multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse)
  plane.set(normal,1).applyMatrix4(virtual.matrixWorldInverse)
  clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
  const m=virtual.projectionMatrix.elements
  q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14])
  clip.multiplyScalar(2/clip.dot(q))
  m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w
  virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert()
  harbour.sea.visible=false
  for(const ground of roads)ground.visible=false
  renderer.setRenderTarget(reflection)
  renderer.render(scene,virtual)
  for(const ground of roads)ground.visible=true
  harbour.sea.visible=true
  harbour.setReflection(reflection.texture,matrix)
  uniforms.useMirror.value=true
  uniforms.reflectedCity.value=reflection.texture
  active=true
 }
}
