import * as T from 'three'
import {makeScars} from './scars'
import {makeRubble} from './rubble'
import {fracture} from './fracture'
import {audio} from './audio'

// A pulse can originate inside the bounds. Project it to the nearest
// exposed face, excluding the underside where it meets the pavement.
function contact({box},source){
 const point=box.clampPoint(source,new T.Vector3())
 const normal=new T.Vector3()
 let nearest=Infinity
 for(const axis of ['x','z','y']){
  for(const sign of [-1,1]){
   if(axis==='y'&&sign===-1)continue
   const side=sign===1?box.max:box.min
   const d=Math.abs(point[axis]-side[axis])
   if(d<nearest){
    nearest=d
    normal.set(0,0,0)[axis]=sign
   }
  }
 }
 point.addScaledVector(normal,nearest)
 point.y=Math.max(.35,point.y)
 return {point,normal}
}

export function makeDestruction(scene,fx,player){
 const scars=makeScars(),rubble=makeRubble(scene),falling=[]
 const glow=new T.PointLight(0xff6522,0,24)
 scene.add(glow)
 let kick=0
 function impulse(point,power){
  const amount=power/(1+point.distanceTo(player)*.024)
  kick=Math.max(kick,amount)
  if(glow.intensity<amount*310){
   glow.position.copy(point)
   glow.intensity=amount*310
  }
 }
 function hit(b,damage,source){
  const {point,normal}=contact(b,source)
  const power=T.MathUtils.clamp(damage/90,.3,1)
  b.hp=Math.max(0,b.hp-damage)
  if(b.hp){
   scars.hit(b,point,normal,power)
   fx.chip(point,normal,power)
   impulse(point.clone().addScaledVector(normal,1.3),power*.17)
   audio.play('crack')
   return
  }
  scars.remove(b)
  const rig=fracture(scene,b,point,normal)
  b.group.visible=false
  falling.push({b,rig,time:0})
  fx.collapse(b.group.position,b.w,b.d,b.h,point,normal)
  impulse(point.clone().addScaledVector(normal,3),1.22)
  audio.play('collapse')
 }
 function update(dt){
  kick*=Math.exp(-dt*6.6)
  glow.intensity*=Math.exp(-dt*9)
  scars.update(dt)
  rubble.update(dt)
  for(let i=falling.length-1;i>=0;i--){
   const c=falling[i],{b,rig}=c
   const prev=c.time
   c.time+=dt
   if(prev<1.45&&c.time>=1.45){
    rubble.add(b)
    impulse(new T.Vector3(b.x,2.5,b.z),.91)
    audio.play('slam')
   }
   if(c.time<3.1)rig.update(c.time)
   else{rig.dispose();falling.splice(i,1)}
  }
 }
 function clear(){
  for(const c of falling)c.rig.dispose()
  falling.length=0
  scars.clear()
  rubble.clear()
  kick=glow.intensity=0
 }
 return {hit,update,clear,get kick(){return kick}}
}
