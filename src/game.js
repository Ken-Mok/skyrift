import * as T from 'three'
import {makeCity} from './city'
import {makeSky} from './sky'
import {makeArmor} from './armor'
import {makeMonster} from './monsters'
import {makeFX} from './fx'
import {makeDestruction} from './destruction'
import {audio} from './audio'
import {V,clamp,shadow} from './engine'
import {suits} from './suits'
import {makeLandmarks} from './landmarks'
import {makeIslands} from './islands'
import {makeHarbour} from './harbour'
import {locations} from './locations'
import {createHUD} from './hud'
const {sin,cos,atan2,min,max,abs,hypot,exp,PI}=Math
const up=V(0,1,0)
const RED=0xff4927
const waves=locations.map(l=>l.types)
const distanceTo=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const damp=(a,b,s,dt)=>a+(b-a)*(1-exp(-s*dt))
function turn(a,b,s,dt){
 return damp(a,a+atan2(sin(b-a),cos(b-a)),s,dt)
}
function overlap(b,p,r=0){
 return abs(p.x-b.x)<b.w/2+r&&abs(p.z-b.z)<b.d/2+r
}
function repel(p,b,r){
 const dx=p.x-b.x,dz=p.z-b.z,ox=b.w/2+r-abs(dx),oz=b.d/2+r-abs(dz)
 if(ox>0&&oz>0){
  if(ox<oz)p.x+=dx>0?ox:-ox
  else p.z+=dz>0?oz:-oz
 }
}
export function createGame(engine,keys,onEnd){
 const scene=engine.world,camera=new T.PerspectiveCamera(63,innerWidth/innerHeight,.06,2200)
 const city=makeCity(scene),sky=makeSky(scene),fx=makeFX(scene)
 const islands=makeIslands(scene),harbour=makeHarbour(scene)
 const towers=[...city.buildings,...makeLandmarks(scene).buildings,...islands.buildings]
 const land=(x,z)=>abs(x)<=216&&(abs(z)<=132||abs(z-500)<=132)||x>=0&&x<=140&&z>=284&&z<=368?0:islands.ground(x,z)
 let remaining,destination,auto,route,arrival,descending,trigger,jab,secured
 const complete=i=>remaining[i].every(n=>n<=0)
 function navigate(index){
  if(index===undefined&&auto){auto=false;hud.notify('取消導航',.7);return}
  if(index!==undefined){destination=index;auto=false}
  const loc=locations[destination]
  if(distanceTo(p,loc)<45&&!complete(destination)){
   locked=true;focus=null;hud.notify('已到達　／　自動鎖定',1.2);return
  }
  const [x,z]=loc.arrival
  arrival=V(x,22,z)
  route=max(42,p.y)
  const diff=arrival.clone().sub(p);diff.y=0
  for(const b of towers)if(b.hp>0&&b.h>route-5){
   const box=b.box.clone().expandByScalar(3)
   box.max.y=300
   const intersect=new T.Ray(p,diff.clone().normalize()).intersectBox(box,V())
   if(intersect&&intersect.distanceTo(p)<diff.length())route=b.h+6
  }
  auto=true;locked=false;flight=true;descending=false;takeoff=0
  audio.play('takeoff');hud.notify('前往'+loc.name,1.25)
 }
 function zones(){
  let i=locations.findIndex(l=>distanceTo(p,l)<86)
  if(wave!==-1&&distanceTo(p,locations[wave])<128)i=wave
  if(i===wave)return
  while(enemies.length)recycle(enemies.pop())
  wave=i;focus=null
  if(wave>=0&&!complete(wave)){
   if(!auto)destination=wave
   deploy()
  }
 }
 function next(){
  const open=locations.map((_,i)=>i).filter(i=>!complete(i))
  if(open.length)destination=open[0]
  return open.length
 }
 const ray=new T.Ray(),point=V()
 const hero=makeArmor(),p=hero.root.position,sh=shadow(scene,2.4),velocity=V()
 const light=new T.PointLight(0x35cfff,0,5)
 scene.add(hero.root,light)
 const destruction=makeDestruction(scene,fx,p)
 engine.effects(harbour,hero.root)
 const enemies=[],orbs=[],pool=[[],[],[]]
 const orbGeometry=new T.IcosahedronGeometry(.32,1)
 const orbMaterial=new T.MeshBasicMaterial({color:0xffef8d})
 const shellGeometry=new T.IcosahedronGeometry(.51,1)
 const shellMaterial=new T.MeshBasicMaterial({color:0xff2800,transparent:true,opacity:.57,blending:T.AdditiveBlending})
 const hud=createHUD()
 let yaw,pitch,dist,shake,locked,target,focus,time,elapsed,wave,kills,brokenBuildings,nextWave,result
 let suit,id,health,armor,recharge,charge,hurt,swapCD,gunCD,fist,fire,flight,boost,move,bank,manual,hit,takeoff
 const middle=()=>p.clone().addScaledVector(up,1.22)
 const center=e=>e.pos.clone().addScaledVector(up,e.height*.51)
 function firstWall(from,dir,range){
  ray.set(from,dir)
  let wall=null
  for(const b of towers){
   if(b.hp<=0||!ray.intersectBox(b.box,point))continue
   const d=point.distanceTo(from)
   if(d<range){wall=b;range=d}
  }
  return {wall,range}
 }
 function visible(a,b){
  const dir=b.clone().sub(a)
  return !firstWall(a,dir.clone().normalize(),dir.length()).wall
 }
 // Keep the left shoulder and both jets visible on tall phones.
 const portraitOffset=()=>clamp(.72-innerWidth/innerHeight,0,.35)
 function reset(selected){
  while(enemies.length)recycle(enemies.pop())
  for(const orb of orbs)scene.remove(orb.mesh)
  orbs.length=0
  for(const b of towers){
   b.maxHP=b.hp=170+b.h*1.4
   b.group.position.set(b.x,0,b.z);b.group.visible=true
   b.group.rotation.set(0,0,0)
   b.box=new T.Box3(V(b.x-b.w/2,0,b.z-b.d/2),V(b.x+b.w/2,b.h,b.z+b.d/2))
  }
  destruction.clear();fx.clear();hud.reset()
  health=100;armor=suits.map(s=>s.hp);recharge=[0,0,0];charge=50
  id=selected;suit=suits[id];hero.setSuit(id)
  p.set(-47,14,83);hero.root.rotation.set(0,PI-.245,0);velocity.set(0,0,0)
  yaw=PI-.245;pitch=-.155;dist=4.92+portraitOffset()*5;shake=0;locked=false;target=focus=result=null
  time=elapsed=wave=kills=brokenBuildings=nextWave=hurt=swapCD=gunCD=fist=fire=move=bank=manual=hit=takeoff=0
  trigger=jab=0;secured=new Set();flight=true;boost=auto=false;manual=4;wave=-1;destination=0
  remaining=waves.map(w=>w.map(()=>Infinity))
  zones()
  update(0)
 }
 function recycle(e){
  e.root.visible=e.shadow.visible=false
  pool[e.type].push(e)
 }
 function deploy(){
  const loc=locations[wave]
  waves[wave].forEach((type,i)=>{
   if(remaining[wave][i]<=0)return
   const air=type===1,king=type===2
   let e=pool[type].pop()
   if(!e){
    e=makeMonster(type)
    e.shadow=shadow(scene,king?8:4)
    e.pos=e.root.position
    scene.add(e.root)
   }
   const [x,z]=loc.spots[i]
   const hp=king?1300:air?110+wave*20:145+wave*25
   Object.assign(e,{type,air,king,index:i,hp:min(hp,remaining[wave][i]),maxHP:hp,height:king?6.8:air?2.5:3.3,radius:king?2.65:1.22,attack:0,cd:(time<1?4.5:1.85)+i*.48,hit:0,seed:i*5,wind:0})
   e.pos.set(x,air?12+i:0,z)
   e.root.rotation.y=atan2(p.x-e.pos.x,p.z-e.pos.z)
   e.root.visible=e.shadow.visible=true
   for(const b of towers)if(b.hp>0)repel(e.pos,b,e.radius)
   enemies.push(e)
   if(wave)fx.ring(e.pos,RED,4)
  })
  nextWave=0
  audio.play(wave===3?'roar':'wave')
  hud.notify(loc.name+'　／　'+(wave===3?'裂隙巨獸':'異獸入侵'),2)
 }
 function damageBuilding(b,damage,source,direct=false){
  if(!b||b.hp<=0)return
  destruction.hit(b,damage,source)
  if(!b.hp)brokenBuildings++
  if(direct)hud.structure(b.hp/b.maxHP)
 }
 function damageEnemy(e,damage){
  if(e.hp<=0)return
  e.hp-=damage;remaining[wave][e.index]=e.hp;e.hit=1;hit=.14
  charge=min(100,charge+damage*(id===1?.18:.12))
  if(e.hp>0)return
  fx.burst(center(e),RED,e.king?6:2.7)
  fx.ring(e.pos,0xff8040,e.king?9:3)
  audio.play('kill')
  shake=max(shake,e.king?.3:.09);kills++
  recycle(e)
  enemies.splice(enemies.indexOf(e),1)
 }
 function pulse(loc,radius,power,color,skip=null){
  for(const e of [...enemies])if(center(e).distanceTo(loc)<radius+e.radius)damageEnemy(e,power)
  for(const b of towers)if(b!==skip&&b.hp>0&&b.box.distanceToPoint(loc)<radius)damageBuilding(b,power,loc,radius<4)
  fx.ring(loc,color,radius)
  fx.burst(loc,color,1.7)
  shake=max(shake,.23)
 }
 function eject(){
  armor[id]=0;recharge[id]=9
  fx.shed(middle(),suit.color)
  pulse(middle(),9,95,suit.color)
  audio.play('break');hurt=.65
  hud.notify('爆甲　／　切換裝甲或等待修復')
 }
 function hurtPlayer(amount){
  if(hurt>0||result)return
  if(armor[id]>0){
   armor[id]=max(0,armor[id]-amount)
   if(!armor[id])eject()
  }else health=max(0,health-amount)
  hurt=.56;shake=.21;audio.play('hurt')
 }
 function select(index){
  if(index===id||swapCD>0)return
  fx.shed(middle(),suit.color)
  id=index;suit=suits[id]
  hero.setSuit(id);swapCD=.55;fire=fist=0
  fx.ring(p,suit.color,2.7)
  hud.notify(suit.name+'　／　'+suit.weapon,1.3)
  audio.play('switch')
 }
 function press(key){
  if(result)return
  if(key==='KeyG')navigate()
  if(key==='Space')takeoff=.19
  if(key==='KeyJ')trigger=.16
  if(key==='KeyF')jab=.14
  if(key==='KeyE'){
   if(charge<100)return hud.notify('超載充能中　'+Math.floor(charge)+'%',1)
   pulse(middle(),24,260,suit.color);charge=0;audio.play('blast');hud.notify('超載衝擊',1)
  }
  if(key==='KeyX'&&armor[id]>0)eject()
  if(key==='KeyQ'){locked=!locked;focus=null;hud.notify(locked?'自動鎖定開啟':'自由瞄準',.85)}
  if(/^Digit[123]$/.test(key))select(+key.slice(-1)-1)
  if(key==='KeyR')select((id+1)%3)
 }
 function look(dx,dy){
  if(!Number.isFinite(dx+dy)||locked)return
  yaw-=dx*.0032
  pitch=clamp(pitch-dy*.003,-1.43,1.1)
  manual=3.5
 }
 function movement(dt){
  const x=(+!!keys.KeyD)-(+!!keys.KeyA)+(keys.x||0),z=(+!!keys.KeyW)-(+!!keys.KeyS)+(keys.z||0)
  const vertical=keys.Space||takeoff>0?1:keys.ControlLeft||keys.KeyC?-1:0
  if(auto&&(x||z||vertical))auto=false
  if(auto){
   const dx=arrival.x-p.x,dz=arrival.z-p.z,d=hypot(dx,dz)
   if(d<2)descending=true
   const dtY=(descending?arrival.y:route)-p.y
   const speed=dtY>1?0:min(78,d*3)
   const v=clamp(dtY*5,-35,46)
   velocity.set(dx*speed/(d||1),v,dz*speed/(d||1))
   if(d<1.8&&abs(dtY)<1){
    auto=false;velocity.set(0,0,0);locked=false;manual=1.5
    const loc=locations[destination]
    yaw=atan2(p.x-loc.x,p.z-loc.z);pitch=-.43
    hud.notify('已抵達　／　'+loc.name,1.5)
    if(complete(destination))next()
   }else{
    const l=locations[destination]
    yaw=turn(yaw,d<14?atan2(p.x-l.x,p.z-l.z):atan2(-dx,-dz),5,dt)
    pitch=damp(pitch,-.11-1/(1+d/45)*.36,4,dt)
   }
  }
  if(vertical>0&&!flight){
   flight=true;velocity.y=7
   audio.play('takeoff');fx.ring(p,suit.color,3)
  }
  boost=auto||(keys.ShiftLeft||keys.ShiftRight)&&!!(x||z||vertical)
  const speed=suit.speed*(flight?1.62:1)*(boost?2.1:1)*(armor[id]?1:1.17)
  const norm=max(1,hypot(x,z))
  if(!auto){
   velocity.x=damp(velocity.x,(x*cos(yaw)-z*sin(yaw))*speed/norm,10,dt)
   velocity.z=damp(velocity.z,(-x*sin(yaw)-z*cos(yaw))*speed/norm,10,dt)
   velocity.y=damp(velocity.y,vertical*(boost?31:15)*(suit.speed/10)**.55,9,dt)
  }
  const oldY=p.y
  p.addScaledVector(velocity,dt)
  p.x=clamp(p.x,-951,315);p.z=clamp(p.z,-131,631);p.y=min(p.y,180)
  let roof=land(p.x,p.z)
  const sea=roof<-.95
  if(sea)roof=.08
  for(const b of towers){
   if(b.hp<=0||!overlap(b,p,.62))continue
   if(oldY>=b.h-.04)roof=b.h
   else repel(p,b,.62)
  }
  if(sea&&p.y<=roof){
   flight=true;p.y=roof;velocity.y=0
  }else if(p.y<=roof&&vertical<=0){
   if(flight){audio.play('land');fx.ring(p,suit.color,3.7);shake=max(shake,.06)}
   flight=false;p.y=roof;velocity.y=0
  }else if(p.y>roof+.05)flight=true
  bank=damp(bank,x/norm,8,dt)
  move=clamp(hypot(velocity.x,velocity.z)/speed,0,1)
  sh.position.set(p.x,sea?-0.92:roof+.025,p.z)
  sh.material.opacity=1/(1+(p.y-roof)*.32)
  audio.engines(flight,!!boost)
 }
 function view(dt){
  const aim=p.clone().addScaledVector(up,1.76)
  const portrait=portraitOffset()
  const shoulder=min(1.18,innerWidth/innerHeight*1.52+portrait*.59)
  let near=null,score=Infinity
  for(const e of enemies){
   const d=center(e).distanceTo(aim)+(visible(aim,center(e))?0:80)
   if(d<score){score=d;near=e}
  }
  if(locked&&!enemies.length)locked=false
  if(!focus||focus.hp<=0||!visible(aim,center(focus)))focus=near
  if(!auto&&((locked&&focus)||(!manual&&move<.05&&near&&!keys.KeyJ))){
   const delta=center(locked?focus:near).sub(aim)
   const horizontal=hypot(delta.x,delta.z)
   const s=locked?10:1.6
   yaw=turn(yaw,atan2(-delta.x,-delta.z)+atan2(shoulder,horizontal+2),s,dt)
   pitch=damp(pitch,clamp(atan2(delta.y,horizontal+1)-.05,-1.42,1.04),s,dt)
  }
  const forward=V(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))
  dist=damp(dist,(boost?6.25:flight?5.12:4.9)+portrait*5,5,dt)
  const offset=V(cos(yaw),0,-sin(yaw)).multiplyScalar(shoulder).addScaledVector(forward,-dist)
  const gap=firstWall(aim,offset.clone().normalize(),offset.length()).range
  offset.setLength(max(.17,gap-.22))
  camera.position.copy(aim).add(offset)
  camera.position.y=max(camera.position.y,land(camera.position.x,camera.position.z)+.45)
  const kick=destruction.kick
  camera.position.x+=shake*(Math.random()-.5)+kick*.097*sin(time*71)
  camera.position.y+=shake*(Math.random()-.5)+kick*.14*cos(time*59)
  camera.rotation.set(pitch,yaw,(flight?bank*(boost?.065:.032):0)+kick*.015*sin(time*34),'YXZ')
  camera.fov=damp(camera.fov,(boost?77:63)+kick*6,7,dt)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  hero.root.visible=gap>1.75
  target=null
  let best=Infinity
  for(const e of enemies){
   const loc=center(e),ndc=loc.clone().project(camera)
   e.screen=ndc;e.clear=visible(aim,loc)
   if(!e.clear||ndc.z>=1||ndc.z<0)continue
   const dist=loc.distanceTo(camera.position)
   const off=hypot(ndc.x*camera.aspect,ndc.y)
   const rank=off+dist*.001
   if(off<.31+2*e.radius/dist&&rank<best){best=rank;target=e}
  }
  if(!auto&&locked&&focus?.clear)target=focus
 }
 function attack(dt){
  if((keys.KeyF||jab>0)&&fist===0){
   jab=0
   fist=.001;audio.play('punch')
  }
  if(fist>0){
   const old=fist;fist+=dt*1.94
   if(old<.47&&fist>=.47){
    const hitPos=middle().add(V(-sin(yaw),0,-cos(yaw)).multiplyScalar(1.65))
    pulse(hitPos,3.7,id===2?158:79,suit.color);audio.play('smash')
   }
   if(fist>=1)fist=0
  }
  const shooting=(keys.KeyJ||trigger>0)&&gunCD<=0&&!fist
  if(shooting){
   trigger=0;fire=.28;gunCD+=suit.rate
  }
  let facing=yaw,tilt=pitch
  if(target&&(fire>0||fist)){
   const d=center(target).sub(middle())
   facing=atan2(-d.x,-d.z)
   tilt=atan2(d.y,hypot(d.x,d.z))
  }
  hero.root.rotation.y=turn(hero.root.rotation.y,facing,shooting?60:16,dt)
  hero.pose({time,dt,flight,move,boost,fire:min(fire*6,1),punch:fist,bank,pitch:tilt,broken:!armor[id]})
  if(!shooting)return
  const origin=hero.muzzle.getWorldPosition(V())
  const dir=camera.getWorldDirection(V())
  const {wall,range}=firstWall(camera.position,dir,182)
  const end=target?center(target):camera.position.clone().addScaledVector(dir,range)
  if(target){
   if(id===0&&armor[id])armor[id]=min(suit.hp,armor[id]+1.5)
   damageEnemy(target,suit.power)
  }else if(wall){
   damageBuilding(wall,suit.power+(id===2?38:0),end,true)
   hit=.09
  }
  if(id===2)pulse(end,5.2,38,suit.color,target?null:wall)
  fx.beam(origin,end,suit.color,[.14,.083,.39][id])
  fx.burst(end,suit.color,id===2?1.5:.52)
  light.position.copy(origin);light.color.set(suit.color);light.intensity=6
  audio.play(['shoot','rapid','heavy'][id])
  shake=max(shake,[.04,.022,.12][id])
 }
 function spit(e,goal){
  const mesh=new T.Mesh(orbGeometry,orbMaterial)
  mesh.add(new T.Mesh(shellGeometry,shellMaterial))
  mesh.position.copy(center(e))
  const dir=goal.clone().sub(mesh.position).normalize().multiplyScalar(e.king?28:19)
  orbs.push({mesh,dir,life:11,damage:e.king?35:17})
  scene.add(mesh)
  audio.play('alert')
 }
 function monsters(dt){
  const goal=middle()
  for(const e of [...enemies]){
   if(e.hp<=0)continue
   const {pos,air,king}=e
   const before=pos.clone()
   e.cd-=dt;e.hit=max(0,e.hit-dt*5)
   const delta=goal.clone().sub(center(e)),distance=hypot(delta.x,delta.z)
   const reach=king?5:2.7
   const ranged=air||p.y-pos.y>3||p.y<.15&&flight||(king&&distance>reach+1)
   const moving=!e.attack&&distance>(ranged?(air?12:8):reach)
   e.root.rotation.y=turn(e.root.rotation.y,atan2(delta.x,delta.z),6,dt)
   if(moving){
    const stride=dt*(air?7:king?4.8:3.65+.39*wave)
    pos.x+=stride*delta.x/distance;pos.z+=stride*delta.z/distance
   }
   if(air)pos.y=damp(pos.y,p.y+5+sin(time*1.55+e.seed)*1.35,2,dt)
   for(const other of enemies)if(other!==e&&abs(other.pos.y-pos.y)<2.6){
    const dx=pos.x-other.pos.x,dz=pos.z-other.pos.z
    const gap=hypot(dx,dz)||.001
    const push=max(0,(e.radius+other.radius)-gap)*min(.5,dt*6)
    pos.x+=dx*push/gap;pos.z+=dz*push/gap
   }
   if(distance<reach*.73&&distance>.001&&!air){
    const push=reach*.73-distance
    pos.x-=delta.x*push/distance;pos.z-=delta.z*push/distance
   }
   let obstacle
   for(const b of towers)if(b.hp>0&&pos.y<b.h&&overlap(b,pos,e.radius)){
    repel(pos,b,e.radius);obstacle=b
   }
   if(!air){
    const y=land(pos.x,pos.z)
    if(y<-.8)pos.copy(before)
    else pos.y=y
   }
   if(!e.attack&&e.cd<=0&&(obstacle||ranged||distance<reach+.3)){
    e.attack=.001;e.victim=obstacle;e.launch=ranged
    if(king)audio.play('roar')
   }
   if(e.attack){
    const old=e.attack
    e.attack+=dt/(king?1.4:.94)
    if(old<.6&&e.attack>=.6){
     if(e.victim){
      e.victim.box.clampPoint(center(e),point)
      fx.burst(point,RED,1.8)
      damageBuilding(e.victim,135,point)
     }else if(e.launch)spit(e,goal)
     else {
      fx.ring(pos,RED,reach+1)
      if(distance<reach+1.1&&abs(p.y-pos.y)<(king?6:3))hurtPlayer(king?39:18)
     }
    }
    if(e.attack>=1){e.attack=0;e.cd=e.victim?.25:e.launch?1.35:.72}
   }
   e.shadow.position.set(pos.x,land(pos.x,pos.z)+.022,pos.z)
   e.shadow.material.opacity=1/(1+pos.y*.35)
   e.pose({time,dt,move:moving?1:0,attack:e.attack,hit:e.hit})
  }
  for(let i=orbs.length-1;i>=0;i--){
   const o=orbs[i],q=o.mesh.position
   const step=o.dir.clone().multiplyScalar(dt)
   const {wall,range}=firstWall(q,step.clone().normalize(),step.length())
   const prev=q.clone()
   q.addScaledVector(step.normalize(),range)
   o.life-=dt
   const contact=new T.Line3(prev,q).closestPointToPoint(goal,true,V()).distanceTo(goal)<1.21
   if(wall||contact||q.y<0||o.life<=0){
    if(wall)damageBuilding(wall,52,q)
    else if(contact)hurtPlayer(o.damage)
    fx.burst(q,RED,1.16)
    scene.remove(o.mesh);orbs.splice(i,1)
   }else if(dt>0)fx.beam(q,q.clone().addScaledVector(o.dir,-.08),RED,.23)
  }
 }
 function finish(outcome){
  result=outcome
  audio.engines(false,false)
  audio.play(result==='won'?'win':'lose')
  onEnd({result,kills,brokenBuildings,elapsed})
 }
 function update(dt){
  if(result)return
  time+=dt;elapsed+=dt
  shake*=exp(-dt*9);light.intensity*=exp(-dt*20)
  charge=min(100,charge+dt*2)
  swapCD=max(0,swapCD-dt);fire=max(0,fire-dt)
  hurt=max(0,hurt-dt);hit=max(0,hit-dt);gunCD=max(0,gunCD-dt)
  manual=max(0,manual-dt)
  for(let i=0;i<3;i++){
   if(recharge[i]>0){
    recharge[i]=max(0,recharge[i]-dt)
    if(!recharge[i])armor[i]=suits[i].hp
   }else if(i!==id)armor[i]=min(suits[i].hp,armor[i]+4*dt)
  }
  movement(dt);takeoff=max(0,takeoff-dt)
  zones();monsters(dt);view(dt);attack(dt)
  trigger=max(0,trigger-dt);jab=max(0,jab-dt)
  destruction.update(dt)
  if(!health)return finish('lost')
  if(wave!==-1&&complete(wave)&&!secured.has(wave)){
   secured.add(wave)
   health=min(100,health+25)
   const left=auto?locations.length-secured.size:next()
   nextWave=left?3.2:1.75
   audio.play('wave')
   hud.notify(locations[wave].name+'　／　區域肅清',2.3)
  }
  if(nextWave>0){
   nextWave=max(0,nextWave-dt)
   if(!nextWave&&secured.size===locations.length)return finish('won')
  }
  harbour.update(dt,time)
  city.update(dt,time);sky.update(camera,time);fx.update(dt)
  hud.draw({dt,time,camera,id,suit,charge,health,armor,recharge,hurt,hit,flight,locked,wave,enemies,target,altitude:p.y,nextWave,p,auto,remaining,destination,complete})
 }
 return {reset,update,look,press,navigate,map:()=>({p,destination,complete,remaining}),render:dt=>engine.draw(camera,dt,boost)}
}
