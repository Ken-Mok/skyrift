import * as T from 'three'
import {mobileGPU} from './device'

const {sin,cos,PI}=Math
const range=(lo,hi)=>lo+Math.random()*(hi-lo)
const angle=()=>range(0,PI*2)

function concrete(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=192
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#e0e1e4'
 ctx.fillRect(0,0,192,192)
 for(let i=0;i<8400;i++){
  const s=range(1,2.5)
  ctx.fillStyle=i%2?'#ffffff7a':'#02040c44'
  ctx.fillRect(range(0,192),range(0,192),s,s)
 }
 ctx.strokeStyle='#0e142684'
 for(let i=0;i<9;i++){
  let x=range(0,140),y=range(0,192)
  ctx.beginPath()
  ctx.moveTo(x,y)
  for(let k=0;k<9;k++)ctx.lineTo(x+=range(1,9),y+=range(-5,5))
  ctx.stroke()
 }
 const tex=new T.CanvasTexture(canvas)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 return tex
}

// Scorch, ash and the contact shadows under individual pieces all share a
// single decal. The canvas covers 28 metres around a 20 metre footprint.
function wreckage(){
 const canvas=document.createElement('canvas')
 const size=canvas.width=canvas.height=384
 const c=canvas.getContext('2d')
 c.translate(size/2,size/2)
 c.scale(size/28,size/28)
 function stain(x,z,w,d,a,color){
  c.save()
  c.translate(x,z)
  c.rotate(a)
  c.scale(w,d)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color)
  g.addColorStop(.12,color)
  g.addColorStop(1,'#080e1900')
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
 }
 stain(0,0,12.5,12.5,0,'#0a0d16ed')
 for(let i=0;i<110;i++){
  const a=angle(),r=range(2,9)
  stain(cos(a)*r,sin(a)*r,range(1,4.6),range(.3,2),a,'#0709188a')
 }
 const positions=[],colors=[],indices=[],uv=[]
 function face(points,tint,light){
  const start=positions.length/3
  const col=new T.Color(tint).multiplyScalar(light)
  for(const [x,y,z] of points){
   positions.push(x,y,z)
   uv.push((x+y*.6)/3,(z+y*.83)/3)
   const ao=light>1.5?1:Math.min(1.32,.46+Math.max(y,0)*1.44)
   colors.push(col.r*ao,col.g*ao,col.b*ao)
  }
  for(let i=2;i<points.length;i++)indices.push(start,start+i-1,start+i)
 }
 // Clockwise in plan view. Offset the corners of the top face to get
 // broken concrete and a sloping surface without separating the side faces.
 function fragment(x,z,w,d,a,y,h,tilt,col,rough=0,power=1){
  const point=(u,v,t)=>[x+cos(a)*u-sin(a)*v,t,z+sin(a)*u+cos(a)*v]
  const sharp=rough===0
  const p=sharp?[[-1,-1],[-1,1],[1,1],[1,-1]]:
    [[-1,-.8],[-1,.56],[range(-.7,0),1],[1,.79],[range(.5,1),-1]]
  const top=[],base=[]
  for(const [u,v] of p){
   const X=u*w*.5,Z=v*d*.5
   const height=y+tilt*u
   top.push(point(X,Z,height))
   base.push(point(X+range(-rough,rough)*w,Z+range(-rough,rough)*d,height-h))
  }
  face(top,col,power)
  for(let i=0;i<p.length;i++){
   const j=(i+1)%p.length
   face([base[i],base[j],top[j],top[i]],col,power*range(.18,.64))
  }
  if(w>.35)stain(x,z,w*.87,d*.84+.19,a,'#060911c0')
 }
 const stones=[0x424453,0x767176,0x3e4c5d,0x59606b,0x343749]
 const count=mobileGPU?34:65
 // Layer many thin slabs and smaller rocks outward from the core.
 for(let i=0;i<count;i++){
  const a=angle(),r=range(0,10)
  const s=range(.38,1.02)*(1.35-r*.095)
  fragment(r*cos(a),r*sin(a),s*range(1.6,4.8),s*range(.7,2.7),angle(),
    s*range(.22,.54),s*.64,s*range(-.26,.26),stones[i%5],.14)
 }
 for(let i=0;i<(mobileGPU?5:8);i++){
  const a=i*(mobileGPU?1.26:.785)+range(-.12,.12),r=range(3,7.4),x=cos(a)*r,z=sin(a)*r
  const b=angle(),w=range(2,5),d=range(1.2,2.6)
  fragment(x,z,w,d,b,.34,.34,.27,0x827d7c,.056)
  // Torn rebar protrudes from the slab's high end.
  for(let j=0;j<3;j++){
   const offset=(j-1)*d*.15
   fragment(x+cos(b)*w*.48-sin(b)*offset,z+sin(b)*w*.48+cos(b)*offset,
    range(1,1.86),.055,b+range(-.12,.12),.44,.065,range(-.3,.14),0x96684c)
  }
 }
 for(let i=0;i<(mobileGPU?5:8);i++){
  const a=i*(mobileGPU?1.26:.785)+range(.21,.47),r=range(3,8),x=cos(a)*r,z=sin(a)*r
  const b=angle(),w=range(2,5)
  fragment(x,z,w,.15,b,.31,.33,.21,0x273144)
  fragment(x,z,w,.35,b,.35,.074,.21,0x63839b)
  fragment(x,z,w,.38,b,.095,.07,.21,0x39435a)
 }
 // Window shards, concrete chips and still-hot seams in the ash.
 for(let i=0;i<(mobileGPU?40:85);i++){
  const a=angle(),r=range(5,12.4),x=cos(a)*r,z=sin(a)*r
  const b=angle(),s=range(.09,.61)
  if(i%3===0){
   face([[x,.06,z],[x-sin(b)*s*.53,.07,z+cos(b)*s*.53],[x+cos(b)*s,.18,z+sin(b)*s]],
     i%2?0x72b9e2:0x3f839a,range(.4,1.6))
  }else fragment(x,z,s,s*.55,b,s*.32,.28,s*.12,stones[i%5],.15)
 }
 for(let i=0;i<16;i++){
  const b=angle(),r=range(2,9),x=cos(b)*r,z=sin(b)*r
  stain(x,z,1.5,1.3,b,'#cc3a0885')
  for(let j=0;j<5;j++){
   const px=x+range(-.66,.66),pz=z+range(-.43,.43),s=range(.06,.29)
   const u=[px-s*.5,.025,pz],v=[px+s*.5,.025,pz-.1]
   const w=[px+.02,.025,pz+.077],tip=[px,range(.065,.22),pz]
   const col=j%2?0xff570d:0xff8b16
   face([u,tip,v],col,range(2,6))
   face([v,tip,w],col,range(2,6))
   face([w,tip,u],col,range(2,6))
  }
 }
 // Fine chips baked onto the ash don't add to the triangle budget.
 for(let i=0;i<900;i++){
  const b=angle(),r=range(.5,12.7),x=cos(b)*r,z=sin(b)*r
  c.fillStyle=i%5?'#0b111dcc':'#938e8199'
  c.fillRect(x,z,range(.04,.18),range(.03,.12))
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setIndex(indices)
 const decal=new T.CanvasTexture(canvas)
 decal.colorSpace=T.SRGBColorSpace
 return {geometry,decal}
}

export function makeRubble(scene){
 const {geometry,decal}=wreckage()
 const time={value:0}
 const material=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,map:concrete()})
 material.onBeforeCompile=shader=>{
  shader.uniforms.heatTime=time
  shader.vertexShader='uniform float heatTime;\n'+shader.vertexShader.replace('#include <color_vertex>',`
   #include <color_vertex>
   if(color.r>1.){
    float phase=position.x*9.+position.z*3.+instanceMatrix[3].x;
    vColor.rgb*=.69+.26*sin(phase+heatTime*3.)+.16*sin(phase*2.+heatTime*7.);
   }`)
 }
 const ground=new T.PlaneGeometry(28,28).rotateX(-PI/2)
 const ash=new T.MeshBasicMaterial({map:decal,transparent:true,depthWrite:false,
   polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 // Two shared instance buffers for all buildings in either district and
 // the islands. Large landmarks get several adjacent patches.
 const chunks=new T.InstancedMesh(geometry,material,192)
 const marks=new T.InstancedMesh(ground,ash,192)
 chunks.count=marks.count=0
 scene.add(chunks,marks)
 const transform=new T.Matrix4(),scale=new T.Vector3()
 function add({x,z,w,d,h}){
  const cols=Math.ceil(w/31),rows=Math.ceil(d/31)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
   const k=chunks.count
   if(k>=chunks.instanceMatrix.count)break
   const quarter=Math.floor(range(0,4)),u=w/cols,v=d/rows
   const px=x+u*(i+.5-cols*.5),pz=z+v*(j+.5-rows*.5)
   const height=Math.min(1.1,.52+h/78,Math.min(u,v)/10)
   scale.set((quarter%2?v:u)/20,height,(quarter%2?u:v)/20)
   transform.makeRotationY(quarter*PI/2+range(-.18,.18)).scale(scale)
   chunks.setMatrixAt(k,transform.setPosition(px,.012,pz))
   marks.setMatrixAt(k,transform.setPosition(px,.031,pz))
   chunks.count=marks.count=k+1
  }
  for(const mesh of [chunks,marks]){
   mesh.instanceMatrix.needsUpdate=true
   mesh.boundingSphere=null
  }
 }
 function update(dt){time.value+=dt}
 function clear(){chunks.count=marks.count=0}
 return {add,update,clear}
}
