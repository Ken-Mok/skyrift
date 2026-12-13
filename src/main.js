import './style.css'
import {icon} from './icons'
import {audio} from './audio'
const $=id=>document.getElementById(id)
for(let i=0;i<54;i++){
  let ember=document.createElement('b')
  ember.style.cssText='left:'+Math.random()*100+'%;top:'+(48+Math.random()*80)+'%;animation-delay:-'+Math.random()*8+'s;animation-duration:'+(4+Math.random()*6)+'s'
  $('embers').append(ember)
}
import {createEngine} from './engine'
import {createGame} from './game'
import {suits} from './suits'
import {locations} from './locations'
const canvas=$('world'),keys={}
let engine,game,garage,mode='menu',panel='',selected=0,preview=0,muted=false,playing=false
const isTouch=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0
document.body.classList.toggle('mobile',isTouch)
function clear(){
 for(const key of Object.keys(keys))delete keys[key]
 $('joy').firstChild.style.transform=''
}
function hideDialog(){
 panel=''
 $('overlay').hidden=true
 $('back').hidden=mode!=='garage'
}
function screen(name){
 clear()
 document.body.dataset.mode=mode=name
 $('hangar').hidden=name!=='garage'
 $('hud').hidden=name!=='game'
 hideDialog()
 playing=mode==='game'
 if(!playing)document.exitPointerLock?.()
 audio.mode(playing?'game':'menu')
}
function dialog(type,label,title,html,buttons){
 panel=type
 playing=false
 clear()
 document.exitPointerLock?.()
 $('overlay').hidden=false
 $('back').hidden=!['map','guide'].includes(type)
 $('heading').textContent=title
 $('section').textContent=label
 $('inside').innerHTML=html
 $('actions').replaceChildren()
 buttons.forEach(([img,name,fn],i)=>{
  const b=document.createElement('button')
  b.className='action'+(!i?' primary':'')
  b.innerHTML=icon(img)+name
  b.onclick=fn
  $('actions').appendChild(b)
 })
 $('dialog').scrollTop=0
}
function menu(){
 screen('menu')
}
function resume(){
 hideDialog()
 playing=true
 last=performance.now()
 audio.mode('game')
}
function back(){
 if(panel==='guide'&&mode==='game'||panel==='map'&&fromPause)pause()
 else if(panel==='guide')hideDialog()
 else if(panel==='map'||panel==='pause')resume()
 else menu()
}
function finish({result,kills,brokenBuildings,elapsed}){
 const won=result==='won'
 audio.mode(result)
 dialog(result,won?'MISSION COMPLETE':'MISSION FAILED',won?'維港守衛成功':'戰甲失去動力',
 '<div class="results">'+[['消滅異獸',kills],['摧毀大廈',brokenBuildings],['作戰時間',Math.floor(elapsed/60)+':'+String(Math.floor(elapsed%60)).padStart(2,'0')]].map(([k,v])=>'<span><b>'+v+'</b>'+k+'</span>').join('')+'</div>',
 [['retry','再次出擊',start],['home','主選單',menu]])
}
function pause(){
 audio.mode('pause')
 dialog('pause','SYSTEM STANDBY','戰鬥暫停','',[['go','繼續戰鬥',resume],['pin','作戰地圖',map],['pad','操作指南',guide],['retry','重新開始',start],['home','主選單',menu]])
}
let fromPause=false
function map(){
 fromPause=panel==='pause'
 audio.mode('pause')
 const {p,complete,remaining}=game.map()
 const x=n=>(n+980)/1320*100,y=n=>(n+170)/840*100
 const points=locations.map((l,i)=>'<button data-to="'+i+'" style="left:'+x(l.x)+'%;top:'+y(l.z)+'%" class="'+(complete(i)?'cleared':'')+'">'+icon('pin')+'<span>'+l.name+'　'+(complete(i)?'✓':remaining[i].filter(n=>n>0).length)+'</span></button>').join('')
 const chart='<div id="chart"><svg viewBox="0 0 1320 840" preserveAspectRatio="none"><path d="M712 16h500v284H712z M732 838V534h233v-90h155v90h92v304z M59 436l70-62 95 15 57 75-41 111-80 38-104-34-45-67z M366 263l71-11 90 71 43 21-46 90-99 47-63-81 30-77z"/><path class="road" d="M725 94h472m-472 64h472m-472 60h472M805 30v254m72-254v254m72-254v254m72-254v254m72-254v254m72-254v254M750 617h443m-443 70h443m-443 70h443M806 562v254m74-254v254m74-254v254m74-254v254m74-254v254m74-254v254"/><path class="paths" d="M923 269L1099 485 470 355 160 480"/><text x="68" y="81">N ↑</text><text x="868" y="151">KOWLOON</text><text x="845" y="695">HONG KONG ISLAND</text><text x="230" y="713">OUTLYING ISLANDS</text></svg><b style="left:'+x(p.x)+'%;top:'+y(p.z)+'%"></b>'+points+'</div>'
 dialog('map','HONG KONG　/　04','作戰地圖',chart+'<p>點選戰區自動飛往目的地　·　移動或按 G 取消導航</p>',[])
 document.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>{resume();game.navigate(+b.dataset.to)})
}
function guide(){
 const actions=[['W A S D','移動'],['滑鼠 / 方向鍵','轉向'],['Space','升空 ／ 懸停'],['C','下降 ／ 着陸'],['Shift','加速'],['左鍵 / J','連射'],['右鍵 / F','動力拳'],['1 2 3 / R','切換裝甲'],['X','爆甲震擊'],['E','超載衝擊'],['Q','自動鎖定'],['M','作戰地圖'],['G','導航飛行'],['Esc / P','暫停']]
 dialog('guide','PILOT MANUAL','操作指南','<div class="keys">'+actions.map(([k,s])=>'<div><kbd>'+k+'</kbd><span>'+s+'</span></div>').join('')+'</div>'+
 '<p>飛到四個戰區消滅異獸。裝甲耗盡會爆甲，九秒後自動修復。<br>命中敵人儲滿能量可釋放超載衝擊。集中火力可摧毀大廈。</p>'+
 (isTouch?'<p>左搖桿移動，拖動畫面瞄準。按住準星連射，點擊地圖選擇目的地。</p>':'<p>點擊戰場鎖定滑鼠，亦可以拖動畫面瞄準。</p>'),[])
}
async function enter(name,fn){
 if(!$('load').hidden)return
 $('loadText').textContent=name==='game'?'正在部署至尖沙咀':'正在連接裝甲庫'
 $('load').hidden=false
 await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 try{
  engine??=createEngine(canvas)
  fn()
  screen(name)
  last=performance.now()
 }catch(e){
  console.error(e)
  menu()
  dialog('error','SYSTEM ERROR','未能載入戰甲','<p>請使用支援 WebGL 2 嘅瀏覽器，並啟用硬件加速。</p>',[['home','返回',menu]])
 }finally{$('load').hidden=true}
}
function start(){
 enter('game',()=>{
  game??=createGame(engine,keys,finish)
  game.reset(selected)
 })
}
function pick(i){
 preview=i
 garage.select(i)
 Array.from($('picks').children).forEach((b,j)=>b.classList.toggle('selected',i===j))
 const suit=suits[i]
 $('no').textContent=i+1
 $('suitTitle').textContent=suit.type+'　／　'+suit.weapon
 $('spec').textContent=suit.info
 $('stats').innerHTML=['火力','機動','防護'].map((label,j)=>'<label>'+label+'<span><b style="width:'+suit.stats[j]*10+'%;background:'+suit.css+'"></b></span></label>').join('')
}
suits.forEach(({name},i)=>{
 const b=document.createElement('button')
 b.textContent=(i+1)+'　'+name;b.onclick=()=>pick(i)
 $('picks').appendChild(b)
})
$('start').onclick=start
$('garage').onclick=()=>enter('garage',()=>{garage=engine.garage();pick(selected)})
$('equip').onclick=()=>{selected=preview;menu()}
$('pause').onclick=pause
$('back').onclick=back
$('mapBtn').onclick=map
document.querySelector('.guide').onclick=guide
$('audio').onclick=()=>{
 muted=!muted;audio.mute(muted)
 $('audio').innerHTML=icon(muted?'mute':'audio')
 $('audio').ariaLabel=muted?'開啟音效':'靜音'
}
if(!document.fullscreenEnabled)$('expand').hidden=true
$('expand').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen()
 else await document.documentElement.requestFullscreen()}
 catch{$('expand').hidden=true}
}
document.onfullscreenchange=()=>$('expand').innerHTML=icon(document.fullscreenElement?'shrink':'expand')
document.addEventListener('pointerdown',e=>{
 audio.start()
 if(e.target.closest('button'))audio.play('click')
})
document.addEventListener('pointerover',e=>{if(e.target.closest('button')&&e.pointerType==='mouse')audio.play('hover')})
document.addEventListener('keydown',e=>{
 const k=e.code
 if(e.repeat||e.metaKey||e.altKey)return
 if(k==='Escape'||k==='KeyP'){
  if(playing)pause()
  else if(panel||mode==='garage')back()
  return
 }
 if(mode==='garage'&&/^Digit[123]$/.test(k))pick(+k.at(-1)-1)
 if(k==='KeyM'&&panel==='map'){back();return}
 if(!playing)return
 e.preventDefault()
 if(k==='KeyM'){map();return}
 keys[k]=true;game.press(k)
})
document.addEventListener('keyup',e=>{delete keys[e.code]})
window.addEventListener('blur',()=>{if(playing)pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()})
canvas.oncontextmenu=e=>e.preventDefault()
const fingers=new Map()
canvas.onpointerdown=e=>{
 if(!playing&&mode!=='garage')return
 if(playing&&e.pointerType==='mouse'){
  const k=e.button===2?'KeyF':'KeyJ'
  keys[k]=true;game.press(k)
  if(!document.pointerLockElement)canvas.requestPointerLock?.()?.catch(()=>{})
 }
 if(e.pointerType!=='mouse'||mode==='garage')canvas.setPointerCapture(e.pointerId)
 fingers.set(e.pointerId,[e.clientX,e.clientY])
}
document.addEventListener('pointermove',e=>{
 if(document.pointerLockElement&&playing){game.look(e.movementX,e.movementY);return}
 const f=fingers.get(e.pointerId)
 if(!f)return
 const dx=e.clientX-f[0],dy=e.clientY-f[1]
 if(playing)game.look(dx*(isTouch?2:1.5),dy*(isTouch?2:1.5))
 if(mode==='garage')garage.rotate(dx)
 fingers.set(e.pointerId,[e.clientX,e.clientY])
})
function release(e){
 fingers.delete(e.pointerId)
 if(e.pointerType==='mouse'){keys.KeyF=false;keys.KeyJ=false}
}
document.addEventListener('pointerup',release)
document.addEventListener('pointercancel',release)
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&playing)pause()})
const held=new Map()
$('hud').addEventListener('pointerdown',e=>{
 const b=e.target.closest('[data-key],#joy')
 if(!b||!playing)return
 const key=b.dataset.key||'stick'
 b.setPointerCapture(e.pointerId);held.set(e.pointerId,key)
 if(key==='stick')stick(e)
 else {keys[key]=true;game.press(key)}
})
function stick(e){
 const rect=$('joy').getBoundingClientRect(),dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2
 const scale=1/Math.max(34,Math.hypot(dx,dy))
 keys.x=dx*scale;keys.z=-dy*scale
 $('joy').firstChild.style.transform='translate('+keys.x*31+'px,'+-keys.z*31+'px)'
}
$('hud').addEventListener('pointermove',e=>{if(held.get(e.pointerId)==='stick')stick(e)})
$('hud').addEventListener('lostpointercapture',e=>{
 const key=held.get(e.pointerId);held.delete(e.pointerId)
 if(key==='stick'){keys.x=keys.z=0;$('joy').firstChild.style.transform=''}
 else delete keys[key]
})
let last=performance.now()
function frame(now){
 requestAnimationFrame(frame)
 const dt=Math.max(0,Math.min(.095,(now-last)/1000))
 last=now
 if(mode==='garage')garage.render(dt,now/1000,engine.renderer)
 if(!playing)return
 if(keys.ArrowLeft||keys.ArrowRight||keys.ArrowUp||keys.ArrowDown)game.look((+!!keys.ArrowRight- +!!keys.ArrowLeft)*dt*650,(+!!keys.ArrowDown- +!!keys.ArrowUp)*dt*500)
 game.update(dt);game.render(dt)
}
requestAnimationFrame(frame)
