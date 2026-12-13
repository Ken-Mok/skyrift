import {probe,makeReflections} from './reflections'
import {makeOptics} from './optics'
import {mobileGPU} from './device'
import * as T from 'three'
import {makeArmor} from './armor'
const {PI,sin}=Math
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const clamp=T.MathUtils.clamp
function light(scene){
 const hemi=new T.HemisphereLight(0xc1deff,0x787baa,1.06)
 scene.add(hemi)
 for(const [color,power,x,y,z] of [[0xfff4df,2.65,-145,190,-80],[0x29beff,3.85,5,3,-4],[0xff751f,3.45,-4,1,5],[0xdbf3ff,1.7,3,6,5]]){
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
function showroom(optics,env){
 const scene=new T.Scene()
 light(scene)
 scene.environment=env
 scene.environmentIntensity=.65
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
 function render(dt,time){
  const narrow=innerWidth/innerHeight<.88
  camera.aspect=innerWidth/innerHeight
  camera.setViewOffset(innerWidth,innerHeight,innerWidth*(narrow?0:-.19),innerHeight*(narrow?.22:0),innerWidth,innerHeight)
  camera.fov=narrow?58:32
  camera.updateProjectionMatrix()
  suit.root.rotation.y=rot+.09*sin(time*.85)
  suit.pose({time,dt})
  optics.draw(scene,camera,false,null,0,dt)
 }
 return {render,select:i=>{suit.setSuit(i);rot=PI-.42},rotate:dx=>rot+=dx*.012}
}
const qualityModes=['自動','流暢','細緻']
const preference='skyrift-quality-v2'
let preset=0
try{preset=Number(localStorage.getItem(preference))||0}catch{}
if(!qualityModes[preset])preset=0
export function qualityLabel(){return qualityModes[preset]}
export function nextQuality(){
 preset=(preset+1)%qualityModes.length
 try{localStorage.setItem(preference,String(preset))}catch{}
}

export function createEngine(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
 renderer.setClearColor(0x071321)
 const optics=makeOptics(renderer)
 const world=new T.Scene()
 if(renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')){
  world.environment=probe()
  world.environmentIntensity=.58
 }
 light(world)
 let scale=1,lastPreset=preset
 function resize(){
  const limit=preset===1?(mobileGPU?670000:1150000):(mobileGPU?1250000:2300000)
  const dpr=Math.min(preset===1?1:mobileGPU?1.5:1.65,devicePixelRatio,Math.sqrt(limit/(innerWidth*innerHeight)))
  renderer.setPixelRatio(dpr*scale)
  renderer.setSize(innerWidth,innerHeight,false)
 }
 resize()
 window.addEventListener('resize',resize)
 let hangar,mirror,player
 // Avoid repeatedly switching render targets near the quality boundary.
 // Faster sampling during sustained drops gets slower GPUs out of high mode early.
 let total=0,frames=0,recovered=0,reduced=false
 return {
  world,renderer,
  garage(){return hangar??=showroom(optics,world.environment)},
  effects(harbour,root){
   mirror=makeReflections(renderer,world,harbour)
   player=root.position
  },
  draw(camera,dt,sprinting){
   if(camera.aspect!==innerWidth/innerHeight){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
   }
   if(preset!==lastPreset){
    lastPreset=preset
    scale=1;total=frames=recovered=0;reduced=false
    resize()
   }
   if(dt>0){total+=dt;frames++}
   const fps=total>0?frames/total:60
   if(total>1.8||(frames>=5&&fps<18)){
    const floor=preset===2?.79:mobileGPU?.68:.65
    const factor=fps<18?.74:fps<32?.86:fps>54?1.06:1
    const next=clamp(scale*factor,floor,1)
    if(next<.8)reduced=true
    recovered=next===1&&fps>54?recovered+total:0
    if(recovered>5)reduced=false
    total=frames=0
    if(next!==scale){scale=next;resize()}
   }
   const high=preset===2||(preset===0&&!mobileGPU&&!reduced)
   if(high){
    // Layer 1 is reserved for solid casters. Skip sprites and distant sky.
    world.traverseVisible(obj=>{
     if(obj.isMesh && !obj.material.transparent && (obj.castShadow||obj.material.isMeshBasicMaterial)
       && obj.material.fog && !obj.userData.ground)obj.layers.enable(1)
    })
   }
   mirror(camera,high)
   optics.draw(world,camera,high,player,sprinting?1:0,dt)
  }
 }
}
