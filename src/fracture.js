import * as T from 'three'
import {mobileGPU} from './device'

const {sin,cos,abs,max,min,ceil,random}=Math
const V=T.Vector3
const up=new V(0,1,0)
const cube=new T.BoxGeometry()
const coreMaterial=new T.MeshStandardMaterial({roughness:.91,metalness:.14})
const scale=new V(),center=new V(),pose=new T.Matrix4(),color=new T.Color()
const clamp=T.MathUtils.clamp
const rand=(a,b)=>a+random()*(b-a)

// Split textured triangles at oblique planes. Mesh vertices include atlas UVs,
// vertex lighting, and three coordinates in the slanted fracture grid.
function slice(poly,axis,cell,count,emit){
 if(axis===3){emit(cell,poly);return}
 const k=axis+8
 let first=count[axis]-1,last=0
 for(const v of poly){
  const i=clamp(Math.floor(v[k]),0,count[axis]-1)
  first=min(first,i);last=max(last,i)
 }
 for(let i=first;i<last;i++){
  const a=[],b=[]
  let prev=poly[poly.length-1]
  for(const curr of poly){
   const da=prev[k]-i-1,db=curr[k]-i-1
   if((da<0)!==(db<0)){
    const t=da/(da-db)
    const edge=prev.map((n,j)=>n+(curr[j]-n)*t)
    a.push(edge);b.push(edge)
   }
   if(db<0)a.push(curr)
   else b.push(curr)
   prev=curr
  }
  if(a.length>2)slice(a,axis+1,cell*count[axis]+i,count,emit)
  poly=b
 }
 if(poly.length>2)slice(poly,axis+1,cell*count[axis]+last,count,emit)
}

// One rigid bone per chunk, not per triangle. Large, continuous facade panels
// and smaller ledges are cut by the same planes and tumble together.
export function fracture(scene,b,impact,normal){
 const {w,h,d,x,z}=b
 const root=new T.Group(),cells=new Map(),parts=[],skins=[]
 const divisions=mobileGPU?4:6
 const count=[min(divisions,max(2,ceil(w/7))),clamp(ceil(h/6),3,divisions+1),min(divisions,max(2,ceil(d/7)))]
 if(w<8)count[0]=1
 if(d<8)count[2]=1
 const tx=w/count[0],ty=h/count[1],tz=d/count[2]
 const pos=new V()
 function cut(obj){
  // Select only one level even if the shadow camera just updated the LOD.
  if(obj.isLOD)return cut(obj.levels[0].object)
  for(const child of obj.children)cut(child)
  if(!obj.isMesh||obj.material.transparent)return
  const {position,uv,color:rgb}=obj.geometry.attributes
  const vertices=[]
  const material=obj.material
  for(let i=0;i<position.count;i++){
   pos.fromBufferAttribute(position,i).applyMatrix4(obj.matrixWorld)
   const X=pos.x-x,Y=pos.y,Z=pos.z-z
   const r=rgb?rgb.getX(i):1,g=rgb?rgb.getY(i):1,blue=rgb?rgb.getZ(i):1
   vertices.push([X,Y,Z,uv?uv.getX(i):0,uv?uv.getY(i):0,r,g,blue,
    X/tx+count[0]/2+.34*sin(Y*.31+Z*.17),Y/ty+.21*sin(X*.4+Z*.24),
    Z/tz+count[2]/2+.29*sin(X*.33-Y*.4)])
  }
  const positionOut=[],tex=[],colors=[],index=[],ids=[],weights=[]
  function emit(key,poly){
   let piece=cells.get(key)
   if(!piece){
    piece={id:parts.length,bounds:new T.Box3(),bone:new T.Bone()}
    cells.set(key,piece);parts.push(piece)
   }
   const start=positionOut.length/3
   for(const v of poly){
    pos.set(v[0],v[1],v[2])
    piece.bounds.expandByPoint(pos)
    positionOut.push(v[0],v[1],v[2])
    tex.push(v[3],v[4]);colors.push(v[5],v[6],v[7])
    ids.push(piece.id,0,0,0);weights.push(1,0,0,0)
   }
   for(let j=2;j<poly.length;j++)index.push(start,start+j-1,start+j)
  }
  const list=obj.geometry.index
  const vertex=i=>vertices[list?list.getX(i):i]
  for(let i=0;i<(list?.count??vertices.length);i+=3){
   slice([vertex(i),vertex(i+1),vertex(i+2)],0,0,count,emit)
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(index)
  geo.setAttribute('position',new T.Float32BufferAttribute(positionOut,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  const skin=new T.SkinnedMesh(geo,new T.MeshBasicMaterial({
   map:material.map,color:material.color,side:T.DoubleSide,vertexColors:true
  }))
  skin.frustumCulled=false
  root.add(skin);skins.push(skin)
 }
 b.group.updateWorldMatrix(true,true)
 cut(b.group)
 const base=new V(x,0,z)
 for(const p of parts){
  const pivot=p.bounds.getCenter(new V())
  p.size=p.bounds.getSize(new V())
  p.start=pivot.clone().add(base)
  const delta=p.start.clone().sub(impact)
  const distance=delta.length()
  const reach=Math.exp(-distance/max(5,min(19,h*.45)))
  const height=clamp(pivot.y/h,0,1)
  const radial=pivot.clone().setY(0).normalize()
  p.out=radial
  // The initial impulse travels outward from the hit. Upper slabs lean
  // into the breach before gravity overtakes the lateral motion.
  p.velocity=delta.normalize().multiplyScalar(reach*rand(4,10))
   .addScaledVector(radial,rand(1.5,4.7)).addScaledVector(normal,reach*7+height*2)
  p.velocity.y=rand(1,3)+reach*rand(4,8)
  p.axis=new V(rand(-.7,.7),rand(-.65,.65),rand(-.7,.7)).addScaledVector(
   new V().crossVectors(up,radial),1.3).normalize()
  p.spin=rand(.48,1.6)+reach*1.7
  p.delay=.025+min(.58,distance/(26+h*.6))+rand(0,.09)
  p.duration=.53+Math.sqrt(height)*rand(.76,1.12)
  p.ground=min(.85,.22+p.size.y*.045)
  p.gravity=max(1,(p.start.y-p.ground+p.velocity.y*p.duration)/(p.duration*p.duration))
  p.bone.position.copy(p.start)
  root.add(p.bone)
  p.inverse=new T.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z)
 }
 const rig=new T.Skeleton(parts.map(p=>p.bone),parts.map(p=>p.inverse))
 for(const skin of skins)skin.bind(rig,new T.Matrix4())
 const frames=new T.InstancedMesh(cube,coreMaterial,parts.length*2)
 frames.frustumCulled=false
 frames.castShadow=true
 frames.instanceMatrix.setUsage(T.DynamicDrawUsage)
 root.add(frames)
 scene.add(root)
 function update(t){
  let n=0
  for(const p of parts){
   const {bone,start,velocity,axis,out,duration,size}=p
   const age=max(0,t-p.delay),air=min(duration,age),landed=max(0,age-duration)
   const slide=.25*(1-Math.exp(-landed*4))
   bone.position.copy(start).addScaledVector(velocity,air+slide)
   bone.position.y=landed>0?p.ground+abs(sin(landed*10))*Math.exp(-landed*5.2)*min(3,.23*start.y):
    start.y+air*(velocity.y-p.gravity*air)
   bone.quaternion.setFromAxisAngle(axis,p.spin*(air*air*.71+slide))
   const s=1-T.MathUtils.smoothstep(landed,.02,.72)
   bone.scale.setScalar(s)
   if(s===0)continue
   // Broken floor edges and exposed concrete, inset behind the outside wall.
   const a=clamp(size.x*.82,.48,tx),c=clamp(size.z*.82,.48,tz)
   const height=clamp(size.y,.6,ty)
   for(let j=0;j<2;j++){
    center.copy(out).multiplyScalar(-min(.68,.16*max(a,c)))
    center.y=j?0:-.22*height
    center.multiplyScalar(s).applyQuaternion(bone.quaternion).add(bone.position)
    scale.set(j?.3:a,j?height:.33,j?.4:c).multiplyScalar(s)
    pose.compose(center,bone.quaternion,scale)
    frames.setMatrixAt(n,pose)
    if(!t)frames.setColorAt(n,color.setHex(j?0x3c4248:0x636373))
    n++
   }
  }
  frames.count=n
  frames.instanceMatrix.needsUpdate=true
  const dim=1-.75*T.MathUtils.smoothstep(t,.08,1.3)
  for(const skin of skins)skin.material.color.setScalar(dim)
 }
 update(0)
 function dispose(){
  scene.remove(root)
  for(const skin of skins){skin.geometry.dispose();skin.material.dispose()}
  frames.dispose()
  rig.dispose()
 }
 return {update,dispose}
}
