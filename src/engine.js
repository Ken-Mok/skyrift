import {mobileGPU} from './device'
import * as T from 'three'
import {makeArmor} from './armor'
const {PI,cos,sin}=Math
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const clamp=T.MathUtils.clamp
function light(scene){
 const hemi=new T.HemisphereLight(0xd2e5ff,0x7f879d,1.65)
 scene.add(hemi)
 for(const [color,power,x,y,z] of [[0xf7fcff,2.4,6,9,4],[0x36cdff,3.3,-3,2,-4],[0xff8035,2.4,5,1,-5]]){
  const light=new T.DirectionalLight(color,power)
  light.position.set(x,y,z)
  scene.add(light)
 }
}

function texture(size,fn){
 const c=document.createElement('canvas')
 c.width=c.height=size
 const ctx=c.getContext('2d')
 ctx.translate(size/2,size/2)
 fn(ctx,size/2)
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace
 return tex
}
const radial=texture(128,(ctx,r)=>{
 const gradient=ctx.createRadialGradient(0,0,0,0,0,r)
 gradient.addColorStop(0,'white')
 gradient.addColorStop(.4,'#ffffffa0')
 gradient.addColorStop(1,'#ffffff00')
 ctx.fillStyle=gradient
 ctx.fillRect(-r,-r,r*2,r*2)
})
export function shadow(scene,size){
 const shadow=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map:radial,color:0x020611,depthWrite:false,transparent:true}))
 shadow.rotation.x=-PI/2
 scene.add(shadow)
 return shadow
}
function showroom(){
 const scene=new T.Scene()
 light(scene)
 scene.background=texture(1024,(ctx,r)=>{
  const g=ctx.createRadialGradient(190,-80,0,190,-80,620)
  g.addColorStop(0,'#316386');g.addColorStop(.6,'#11273f');g.addColorStop(1,'#050e1b')
  ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r)
  ctx.strokeStyle='#78e9ff1a'
  for(const n of [225,227,258,349,350,361]){
   ctx.beginPath();ctx.ellipse(202,-10,n*.63,n,0,0,2*PI);ctx.stroke()
  }
  for(let i=0;i<1600;i++){
   let s=Math.random()*1.5
   ctx.fillStyle='rgba(161,230,255,'+Math.random()*.5+')'
   ctx.fillRect(Math.random()*1024-r,Math.random()*1024-r,s,s)
  }
 })
 scene.fog=new T.FogExp2(0x10223a,.045)
 const map=texture(1024,(ctx,r)=>{
  const g=ctx.createRadialGradient(0,0,0,0,0,r)
  g.addColorStop(0,'#52798b');g.addColorStop(.33,'#243754');g.addColorStop(1,'#06132500')
  ctx.fillStyle=g;ctx.fillRect(-r,-r,2*r,2*r)
  for(const [radius,width,color] of [[120,2,'#0c172a'],[125,1,'#bbfaff'],[152,26,'#0b1d30'],[167,4,'#79faff'],[179,3,'#103448'],[218,2,'#6abaff'],[268,1,'#5c8aaa']]){
   ctx.lineWidth=width;ctx.strokeStyle=color
   ctx.beginPath();ctx.arc(0,0,radius,0,2*PI);ctx.stroke()
  }
  for(let j=0;j<120;j++){
   ctx.rotate(PI/60)
   ctx.fillStyle=j%10?'#86cee8':'#ff9329'
   ctx.fillRect(-1.5,185,3,j%10?8:22)
   if(j%10===0)ctx.fillRect(-9,140,18,5)
  }
 })
 const deck=new T.Mesh(new T.PlaneGeometry(6.6,6.6),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 deck.rotation.x=-PI/2
 scene.add(deck)
 const sh=shadow(scene,1.7);sh.position.y=.018;sh.renderOrder=1
 const suit=makeArmor()
 scene.add(suit.root)
 const camera=new T.PerspectiveCamera(32,1,.05,100)
 camera.position.set(0,1.59,5.15)
 camera.lookAt(0,1.14,0)
 let rot=PI-.42
 function render(dt,time,renderer){
  const narrow=innerWidth/innerHeight<.88
  camera.aspect=innerWidth/innerHeight
  camera.setViewOffset(innerWidth,innerHeight,innerWidth*(narrow?0:-.19),innerHeight*(narrow?.22:0),innerWidth,innerHeight)
  camera.fov=narrow?58:32
  camera.updateProjectionMatrix()
  suit.root.rotation.y=rot+.09*sin(time*.85)
  suit.pose({time,dt})
  renderer.render(scene,camera)
 }
 return {render,select:i=>{suit.setSuit(i);rot=PI-.42},rotate:dx=>rot+=dx*.012}
}
export function createEngine(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:!mobileGPU,alpha:false,powerPreference:'high-performance'})
 renderer.setClearColor(0x071321)
 const world=new T.Scene()
 light(world)
 let scale=1
 function resize(){
  const limit=mobileGPU?1250000:2600000
  renderer.setPixelRatio(Math.min(mobileGPU?1.35:1.65,devicePixelRatio,Math.sqrt(limit/(innerWidth*innerHeight)))*scale)
  renderer.setSize(innerWidth,innerHeight,false)
 }
 resize()
 window.addEventListener('resize',resize)
 let hangar
 let total=0,frames=0
 return {
  world,renderer,
  garage(){return hangar??=showroom()},
  draw(camera,dt){
   if(camera.aspect!==innerWidth/innerHeight){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
   }
   total+=dt;frames++
   if(total>1.6){
    const next=clamp(scale*(frames/total<33?.83:frames/total>56?1.08:1),.6,1)
    total=frames=0
    if(next!==scale){scale=next;resize()}
   }
   renderer.render(world,camera)
  }
 }
}
