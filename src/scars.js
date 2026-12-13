import * as T from 'three'

// A single mask in linear space, shared across all impacts. The channels hold
// soot, molten seams, exposed stone and the first instant of the blast.
// Even the tallest tower can take fewer than 32 distinct light hits. Keep the
// uniform arrays bounded and exit the fragment loop at the live count.
const limit = 32
const {abs,min,max,sqrt,cos,sin,floor,hypot,PI} = Math
const saturate = n => min(1,max(0,n))
let mask
function blastMask(){
  if(mask)return mask
  const width=256,half=width/2
  const pixels=new Uint8Array(width*width*4)
  let seed=3171
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const field=Float32Array.from({length:width*width},()=>rand()-.5)
  const mix=(a,b,f)=>a+f*(b-a)
  function noise(x,y,step){
    const u=x/step,v=y/step,i=floor(u)+floor(v)*width
    return mix(mix(field[i],field[i+1],u%1),mix(field[i+width],field[i+width+1],u%1),v%1)
  }
  for(let y=0;y<width;y++)for(let x=0;x<width;x++){
    const s=y*width+x,k=4*s
    const radius=hypot(x-half,y-half)/half
    const coarse=noise(x,y,23),chips=noise(x,y,6),grain=field[s]
    const edge=radius+.27*coarse+.13*chips+.061*grain
    const rim=abs(edge-.395)
    const falloff=saturate((1-radius)*6)
    const dust=saturate((.84-edge)*2.12)
    const molten=saturate(1-rim*14)*(.81+chips*.4+grain*.46)
    const rubble=saturate(1-rim*4.6)*saturate(chips*1.3+grain*.55+.32)
    pixels[k]=255*falloff*max(dust*dust,saturate((.53-edge)*12))
    pixels[k+1]=255*saturate(molten+max(0,1-rim*4.2)*.15)
    pixels[k+2]=255*rubble
    pixels[k+3]=255*saturate((.8-edge)*1.58)*falloff
  }
  // Chipped branches leave a charred outline even after the initial glow fades.
  function fissure(x,y,angle,steps,thickness){
    for(let i=0;i<steps;i++){
      const a=angle+(rand()-.5)*.93,length=3+rand()*5
      const dx=length*cos(a),dy=length*sin(a)
      const spread=thickness*(1-.72*i/steps)
      for(let py=floor(y)-11;py<=y+11;py++)for(let px=floor(x)-11;px<=x+11;px++){
        if(px<0||py<0||px>=width||py>=width)continue
        const t=saturate(((px-x)*dx+(py-y)*dy)/(length*length))
        const dist=hypot((px-x)-t*dx,(py-y)-t*dy)
        if(dist>spread*2.8+.66)continue
        const k=(py*width+px)*4
        const fade=saturate((half-.7-hypot(px-half,py-half))/15)
        const core=saturate(spread+.46-dist)*fade
        pixels[k]=max(pixels[k],255*saturate(spread*2.8+.66-dist)*fade)
        pixels[k+1]=max(pixels[k+1],255*core*(.66+rand()*.34))
        pixels[k+3]=max(pixels[k+3],204*core)
      }
      x+=dx;y+=dy
      if(thickness>1.1&&rand()<.28)fissure(x,y,angle+(rand()>.5?.69:-.69),floor(steps*.32),thickness*.45)
    }
  }
  for(let i=0;i<16;i++){
    const a=((i+rand()*.8)/16)*2*PI
    fissure(half+cos(a)*40,half+sin(a)*40,a,5+floor(rand()*11),1.03+rand()*1.42)
  }
  mask=new T.DataTexture(pixels,width,width)
  mask.generateMipmaps=true
  mask.minFilter=T.LinearMipmapLinearFilter
  mask.magFilter=T.LinearFilter
  mask.needsUpdate=true
  return mask
}

// Project directly onto the building's rendered fragments. A shallow depth
// range reaches recessed windows and projecting trim, but not the opposite wall.
const vertex='varying vec3 scarWorld;'
const fragment=`
  varying vec3 scarWorld;
  uniform sampler2D scarMask;
  uniform int scarCount;
  uniform vec4 scarCenter[${limit}];
  uniform vec4 scarAxis[${limit}];
  uniform vec4 scarPlane[${limit}];
  uniform float scarClock;
  void applyScars(inout vec3 color) {
    float soot=0.,rock=0.,ember=0.,pulse=0.;
    for(int k=0;k<${limit};k++){
      if(k>=scarCount)break;
      vec3 delta=scarWorld-scarCenter[k].xyz;
      vec3 N=scarPlane[k].xyz;
      float depth=abs(dot(delta,N))*scarPlane[k].w;
      if(depth>=1.)continue;
      vec3 U=scarAxis[k].xyz;
      vec2 p=vec2(dot(delta,U),dot(delta,cross(N,U)))*scarCenter[k].w;
      if(dot(p,p)>=1.)continue;
      vec4 stain=texture2D(scarMask,p*.5+.5)*(1.-smoothstep(.74,1.,depth));
      float age=scarClock-scarAxis[k].w;
      float heat=.36+.63*exp(-age*1.6)+.054*sin(age*7.+float(k));
      soot=max(soot,stain.r);
      rock=max(rock,stain.b);
      ember=max(ember,stain.g*heat);
      pulse=max(pulse,stain.a*(1.-smoothstep(.0,.24,age)));
    }
    color=mix(color,vec3(.003,.002,.004)+rock*vec3(.153,.087,.058),soot);
    color+=ember*vec3(2.06,.138,.009)+ember*ember*vec3(1.2,.67,.088);
    color+=pulse*vec3(2.5,.56,.068)+pulse*pulse*vec3(1.9,1.38,.67);
  }
`

function scarMaterial(source,uniforms){
  const copy=source.clone()
  // Keep existing material customisations. Every building has its own uniforms
  // but shares a compiled program with other buildings of the same finish.
  const key=source.customProgramCacheKey()
  copy.customProgramCacheKey=()=>key+'-blast-scars'
  copy.onBeforeCompile=(shader,renderer)=>{
    source.onBeforeCompile.call(copy,shader,renderer)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=vertex+'\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      scarWorld=(modelMatrix*vec4(transformed,1.)).xyz;
    `)
    shader.fragmentShader=fragment+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      applyScars(outgoingLight);
      #include <opaque_fragment>
    `)
  }
  return copy
}

function attach(building,clock){
  const vectors=()=>({value:Array.from({length:limit},()=>new T.Vector4())})
  const uniforms={
    scarClock:clock,scarMask:{value:blastMask()},scarCount:{value:0},
    scarCenter:vectors(),scarAxis:vectors(),scarPlane:vectors()
  }
  const originals=new Map(),copies=new Map(),surfaces=[]
  function clone(material){
    if(!material||material.transparent||material.isShaderMaterial)return material
    if(!copies.has(material))copies.set(material,scarMaterial(material,uniforms))
    return copies.get(material)
  }
  // Use the fine model for targeting even if a distant LOD is currently active.
  function visit(node,primary){
    if(node.isMesh){
      const list=Array.isArray(node.material)
      const replacement=list?node.material.map(clone):clone(node.material)
      const changed=list?replacement.some((m,i)=>m!==node.material[i]):replacement!==node.material
      if(changed){
        originals.set(node,node.material)
        node.material=replacement
        if(primary)surfaces.push(node)
      }
    }
    for(const child of node.children){
      visit(child,primary&&(!node.isLOD||child===node.levels[0]?.object))
    }
  }
  visit(building.group,true)
  return {uniforms,originals,copies,surfaces}
}

export function makeScars(){
  blastMask()
  const active=new Map(),clock={value:0}
  const cast=new T.Raycaster(),center=new T.Vector3(),probe=new T.Vector3()
  const N=new T.Vector3(),U=new T.Vector3(),offset=new T.Vector3()
  const hits=[]
  function project(b,surfaces,point){
    b.group.updateWorldMatrix(true,true)
    cast.ray.direction.copy(N).negate()
    // The coarse box can overshoot tapered roofs or rounded corners.
    // Retry just inside the silhouette before falling back to box coordinates.
    for(const inset of [0,.09,.26,.55]){
      probe.copy(point).lerp(center,inset)
      const plane=offset.subVectors(point,probe).dot(N)
      cast.ray.origin.copy(probe).addScaledVector(N,plane+5)
      hits.length=0
      cast.intersectObjects(surfaces,false,hits)
      if(hits.length)return hits[0].point
    }
    return point
  }
  function hit(b,point,normal,strength=1){
    let state=active.get(b)
    if(!state){
      state=attach(b,clock)
      active.set(b,state)
    }
    const {scarCenter,scarAxis,scarPlane,scarCount}=state.uniforms
    center.set(b.x,b.h*.5,b.z)
    if(normal)N.copy(normal).normalize()
    else N.set(0,0,0)
    if(!N.lengthSq())N.subVectors(point,center).normalize()
    if(!N.lengthSq())N.set(0,1,0)
    const p=project(b,state.surfaces,point)
    const power=saturate(strength)
    const damage=b.maxHP>0?saturate(1-b.hp/b.maxHP):0
    const span=min(b.w,b.d,b.h)
    const maxRadius=min(10,span*.59+1.3)
    let size=min(maxRadius,1.58+power*2.73+damage*1.78)
    let slot=-1,closest=Infinity
    for(let i=0;i<scarCount.value;i++){
      const s=scarCenter.value[i],plane=scarPlane.value[i]
      if(N.dot(plane)<.985)continue
      const d=offset.subVectors(p,s).lengthSq()
      if(d<closest){slot=i;closest=d}
    }
    // Concentrated fire widens one breach without changing the crack pattern.
    const old=slot>=0?1/scarCenter.value[slot].w:0
    const merge=closest<(.41*max(size,old))**2
    if(!merge){
      if(scarCount.value<limit)slot=scarCount.value++
      else slot=scarAxis.value.reduce((s,a,i,arr)=>a.w<arr[s].w?i:s,0)
    }
    const s=scarCenter.value[slot],axis=scarAxis.value[slot]
    if(merge){
      size=min(maxRadius,sqrt(size*size*.46+old*old))
      s.x+=(p.x-s.x)*.18;s.y+=(p.y-s.y)*.18;s.z+=(p.z-s.z)*.18
      s.w=1/size
    }else{
      s.set(p.x,p.y,p.z,1/size)
      U.set(0,1,0)
      if(abs(N.y)>.9)U.set(1,0,0)
      U.cross(N).normalize().applyAxisAngle(N,(slot+1)*2.4)
      axis.set(U.x,U.y,U.z,clock.value)
    }
    axis.w=clock.value
    const depth=min(span*.7,2.72+size*.32)
    scarPlane.value[slot].set(N.x,N.y,N.z,1/depth)
  }
  function remove(b){
    const state=active.get(b)
    if(!state)return
    for(const [mesh,material] of state.originals)mesh.material=material
    for(const material of state.copies.values())material.dispose()
    active.delete(b)
  }
  function clear(){
    for(const b of active.keys())remove(b)
    clock.value=0
  }
  return {hit,update(dt){clock.value+=dt},remove,clear}
}
