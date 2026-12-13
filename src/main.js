import './style.css'
import {createControls} from './controls'
import {icon} from './icons'
import {audio} from './audio'
import {protectViewport} from './viewport'
protectViewport()
const $=id=>document.getElementById(id)
for(let i=0;i<54;i++){
  let ember=document.createElement('b')
  ember.style.cssText='left:'+Math.random()*100+'%;top:'+(48+Math.random()*80)+'%;animation-delay:-'+Math.random()*8+'s;animation-duration:'+(4+Math.random()*6)+'s'
  $('embers').append(ember)
}
import {createEngine,qualityLabel,nextQuality} from './engine'
import {createGame} from './game'
import {suits} from './suits'
import {locations} from './locations'
const canvas=$('world'),keys={}
let engine,game,garage,mode='menu',panel='',selected=0,preview=0,playing=false
const controls=createControls({
 canvas,keys,playing:()=>playing,inGarage:()=>mode==='garage',
 press:k=>game.press(k),look:(x,y)=>game.look(x,y),rotate:x=>garage.rotate(x),pause
})
function hideDialog(){
 panel=''
 $('overlay').hidden=true
 $('back').hidden=mode!=='garage'
}
function screen(name){
 controls.clear()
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
 controls.clear()
 document.exitPointerLock?.()
 $('overlay').hidden=false
 $('back').hidden=!['map','guide'].includes(type)
 $('heading').textContent=title
 $('section').textContent=label
 $('inside').innerHTML=html
 $('actions').classList.toggle('paused',type==='pause')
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
 const label=()=>'畫質 · '+qualityLabel()
 function changeQuality(event){
  nextQuality()
  event.currentTarget.innerHTML=icon('quality')+label()
 }
 dialog('pause','SYSTEM STANDBY','戰鬥暫停','',[
  ['go','繼續戰鬥',resume],['pin','作戰地圖',map],['pad','操作指南',guide],
  ['retry','重新開始',start],['quality',label(),changeQuality],['home','主選單',menu]
 ])
}
let fromPause=false
function map(){
 fromPause=panel==='pause'
 audio.mode('pause')
 const {p,complete,remaining}=game.map()
 const x=n=>(n+980)/1320*100,y=n=>(n+170)/840*100
 const points=locations.map((l,i)=>'<button data-to="'+i+'" style="left:'+x(l.x)+'%;top:'+y(l.z)+'%" class="'+(complete(i)?'cleared':'')+'">'+icon('pin')+'<span>'+l.name+'　'+(complete(i)?'✓':remaining[i].filter(n=>n>0).length)+'</span></button>').join('')
 const chart='<div id="chart"><svg viewBox="0 0 1320 840" preserveAspectRatio="none"><path d="M712 16h500v284H712z M732 838V534h233v-90h155v90h92v304z M59 436l70-62 95 15 57 75-41 111-80 38-104-34-45-67z M366 263l71-11 90 71 43 21-46 90-99 47-63-81 30-77z"/><path class="road" d="M725 94h472m-472 64h472m-472 60h472M805 30v254m72-254v254m72-254v254m72-254v254m72-254v254m72-254v254M750 617h443m-443 70h443m-443 70h443M806 562v254m74-254v254m74-254v254m74-254v254m74-254v254m74-254v254"/><path class="paths" d="M923 269L1099 485 470 355 160 480"/><text x="68" y="81">N ↑</text><text x="868" y="151">KOWLOON</text><text x="845" y="695">HONG KONG ISLAND</text><text x="230" y="713">OUTLYING ISLANDS</text></svg><b style="left:'+x(p.x)+'%;top:'+y(p.z)+'%"></b>'+points+'</div>'
 dialog('map','HONG KONG　/　04','作戰地圖',chart+'<p>點選戰區自動飛往目的地，移動即可取消導航</p>',[])
 document.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>{resume();game.navigate(+b.dataset.to)})
}
function guide(){
 const actions=controls.touch?[
  ['左搖桿','移動'],['拖動畫面','瞄準'],['升 ／ 降','飛行、着陸'],['衝','加速'],
  ['按住準星','連射、拖動瞄準'],['拳','動力拳'],['換裝 ／ 爆甲','更換、引爆裝甲'],['地圖','自動飛往戰區']
 ]:[['W A S D','移動'],['滑鼠 / 方向鍵','轉向'],['Space','升空 ／ 懸停'],['C','下降 ／ 着陸'],['Shift','加速'],['左鍵 / J','連射'],['右鍵 / F','動力拳'],['1 2 3 / R','切換裝甲'],['X','爆甲震擊'],['E','超載衝擊'],['Q','自動鎖定'],['M','作戰地圖'],['G','導航飛行'],['Esc / P','暫停']]
 dialog('guide','PILOT MANUAL','操作指南','<div class="keys '+(controls.touch?'touch-guide':'')+'">'+actions.map(([k,s])=>'<div><kbd>'+k+'</kbd><span>'+s+'</span></div>').join('')+'</div>'+
 '<p>飛到四個戰區消滅異獸。裝甲耗盡會爆甲，九秒後自動修復。<br>命中敵人儲滿能量可釋放超載衝擊。集中火力可摧毀大廈。</p>'+
 (controls.touch?'<p>按「鎖定」追蹤目標。右上角可切換鍵盤滑鼠。</p>':'<p>點擊戰場鎖定滑鼠，亦可以拖動畫面瞄準。</p>'),[])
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
  // Submit the first complete 3D frame underneath the loading screen.
  // On WebKit it can take a few seconds to compile the first shaders.
  if(name==='game')game.render(0)
  else garage.render(0,performance.now()/1000)
  await new Promise(resolve=>requestAnimationFrame(resolve))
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
const speaker=$('audio')
audio.onChange(enabled=>{
 speaker.innerHTML=icon(enabled?'audio':'mute')
 speaker.title=enabled?'靜音':'開啟音效'
 speaker.setAttribute('aria-label',speaker.title)
})
speaker.onclick=()=>{
 const enable=!audio.enabled()
 audio.mute(!enable)
 if(enable)audio.play('click')
}
if(!document.fullscreenEnabled)$('expand').hidden=true
$('expand').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen()
 else await document.documentElement.requestFullscreen()}
 catch{$('expand').hidden=true}
}
document.onfullscreenchange=()=>$('expand').innerHTML=icon(document.fullscreenElement?'shrink':'expand')
// A touch pointerdown isn't a user activation in every browser. Retry on
// release and keyboard activation, but let the speaker choose its own state.
function wakeSound(e){
 if(e.target.closest?.('#audio'))return
 audio.start()
 if(e.type==='pointerdown'&&e.target.closest('button'))audio.play('click')
}
document.addEventListener('pointerdown',wakeSound,true)
document.addEventListener('touchend',wakeSound,{capture:true,passive:true})
document.addEventListener('click',wakeSound,true)
document.addEventListener('pointerover',e=>{if(e.target.closest('button')&&e.pointerType==='mouse')audio.play('hover')})
document.addEventListener('keydown',e=>{
 const k=e.code
 if(e.repeat||e.metaKey||e.altKey)return
 wakeSound(e)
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
 controls.keyDown(k)
})
document.addEventListener('keyup',e=>controls.keyUp(e.code))
window.addEventListener('blur',()=>{if(playing)pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()})
let contextLost=false
canvas.addEventListener('webglcontextlost',e=>{
 e.preventDefault()
 contextLost=true
 if(playing)pause()
})
canvas.addEventListener('webglcontextrestored',()=>{contextLost=false})
let last=performance.now()
function frame(now){
 requestAnimationFrame(frame)
 const dt=Math.max(0,Math.min(.095,(now-last)/1000))
 last=now
 if(contextLost||!$('load').hidden)return
 if(mode==='garage')garage.render(dt,now/1000)
 if(!playing)return
 if(keys.ArrowLeft||keys.ArrowRight||keys.ArrowUp||keys.ArrowDown)game.look((+!!keys.ArrowRight- +!!keys.ArrowLeft)*dt*650,(+!!keys.ArrowDown- +!!keys.ArrowUp)*dt*500)
 game.update(dt);game.render(dt)
}
requestAnimationFrame(frame)
