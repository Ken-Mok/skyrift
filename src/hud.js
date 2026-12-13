import {locations} from './locations'
import {icon} from './icons'
import {clamp,V} from './engine'
const $=id=>document.getElementById(id)
const text=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s}
const lessons=[
 'WASD 移動　　Q 鎖定　　左鍵連射　　F 動力拳',
 '按住 SPACE 升空　　C 降落　　SHIFT 加速',
 '1  2  3 切換裝甲　　X 爆甲　　E 超載衝擊',
 'M 地圖　　G 導航　　集中射擊可摧毀大廈'
]
export function createHUD(){
 const markers=[]
 for(let i=0;i<6;i++){
  const el=document.createElement('div')
  el.innerHTML='<span></span><div><b></b></div>'
  $('targets').append(el)
  markers.push(el)
 }
 $('skills').innerHTML=[['KeyR','suit','換裝','R'],['KeyX','break','爆甲','X'],['KeyE','nova','超載','E'],['KeyQ','target','鎖定','Q']].map(([key,img,name,label])=>'<button data-key="'+key+'"><kbd>'+label+'</kbd>'+icon(img)+'<small>'+name+'</small></button>').join('')
 const [swap,burst,nova,lock]=$('skills').children
 let life,wallLife
 function structure(ratio){
  wallLife=ratio?1.25:1.55
  const bar=$('structure')
  bar.classList.toggle('down',ratio===0)
  bar.querySelector('b').style.transform='scaleX('+ratio+')'
  bar.querySelector('span').textContent=ratio?'結構強度  '+Math.ceil(ratio*100)+'%':'建築倒塌'
 }
 function notify(s,duration=2){
  text('notice',s);life=duration
 }
 function meter(name,n,total){
  const root=$(name)
  root.querySelector('b').style.transform='scaleX('+n/total+')'
  root.querySelector('span').textContent=Math.ceil(n)
 }
 function draw({dt,time,camera,id,suit,charge,health,armor,recharge,hurt,hit,flight,locked,wave,total,enemies,target,altitude,nextWave,p,auto,destination,remaining,complete}){
  wallLife-=dt
  $('structure').style.opacity=clamp(wallLife*4,0,1)
  life-=dt
  $('notice').style.opacity=clamp(life*4,0,1)
  text('lesson',lessons[Math.floor(time/6)]||'')
  const loc=locations[destination]
  const here=wave>=0&&!complete(wave)
  const d=Math.round(Math.hypot(p.x-loc.x,p.z-loc.z))
  const waypoint=$('waypoint')
  waypoint.hidden=here||auto||d<60
  if(!waypoint.hidden){
   const v=V(loc.x,26,loc.z).project(camera)
   const sign=v.z>1?-1:1
   let x=v.x*sign,y=v.y*sign
   const off=sign<0||Math.abs(x)>.75||Math.abs(y)>.55
   if(off){
    if(sign<0)x=Math.sign(x||1)*Math.max(1,Math.abs(x))
    const scale=Math.max(Math.abs(x)/.76,Math.abs(y)/.55)
    x/=scale;y/=scale
   }
   waypoint.classList.toggle('edge',off)
   waypoint.style.transform='translate('+Math.round((x+1)*innerWidth*.5)+'px,'+Math.round((1-y)*innerHeight*.5)+'px) translate(-50%,-50%)'
   waypoint.firstChild.style.transform=off?'rotate('+Math.atan2(-y,x)+'rad)':''
   waypoint.lastChild.textContent=d+' m'
  }
  const boss=enemies.find(e=>e.king)
  $('boss').hidden=!boss||auto
  if(boss)$('boss').querySelector('b').style.transform='scaleX('+boss.hp/boss.maxHP+')'
  const done=locations.filter((l,i)=>complete(i)).length
  text('wave',(here&&!auto?locations[wave]:loc).name)
  text('tally',done+' / 4')
  $('progress').firstChild.style.transform='scaleX('+done/4+')'
  text('missionText',here&&!auto?'消滅異獸　'+enemies.length+' 隻':auto?'自動導航中　'+d+' m':'前往戰區　'+d+' m')
  $('navigate').hidden=here&&!auto||done===4
  text('navigate',(document.body.classList.contains('mobile')?'':'G　')+(auto?'取消導航':'飛往'+loc.name))
  text('equipped',suit.name+'  /  '+suit.weapon)
  text('armorState',recharge[id]?'修復中 '+Math.ceil(recharge[id])+'s':flight?'高度 '+Math.ceil(altitude)+' m':'地面')
  $('hud').style.setProperty('--suit',suit.css)
  meter('health',health,100);meter('shield',armor[id],suit.hp)
  $('damage').style.opacity=hurt*1.6
  $('hit').style.opacity=Math.min(1,hit*10)
  $('aim').classList.toggle('on',!!target)
  lock.classList.toggle('on',locked)
  nova.classList.toggle('ready',charge>=100)
  nova.lastChild.textContent=charge>=100?'超載':Math.floor(charge)+'%'
  burst.disabled=armor[id]===0
  markers.forEach((el,i)=>{
   const e=enemies[i]
   el.hidden=!e||!e.screen
   if(el.hidden)return
   const xy=e.screen
   const head=e.pos.clone().add(V(0,e.height+.6,0)).project(camera)
   const off=xy.z>1||xy.z<0||Math.abs(xy.x)>.99||Math.abs(xy.y)>.99
   const direction=xy.z>1?-1:1
   const x=clamp((off?xy.x:head.x)*direction,-.9,.9), y=clamp((off?xy.y:head.y)*direction,-.8,.83)
   el.style.transform='translate('+Math.round((x+1)*innerWidth*.5)+'px,'+Math.round((1-y)*innerHeight*.5)+'px)'
   el.className=(off?'edge ':'')+(e===target?'selected ':'')+(e.king?'boss ':'')+(e.clear?'':'dim')
   if(off)el.firstChild.style.transform='rotate('+Math.atan2(-y,x)+'rad)'
   else el.firstChild.style.transform=''
   el.lastChild.firstChild.style.transform='scaleX('+Math.max(0,e.hp/e.maxHP)+')'
  })
 }
 return {draw,notify,structure,reset(){wallLife=life=0}}
}
