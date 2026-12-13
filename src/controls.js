import {icon} from './icons'
import {prefersTouch} from './device'

// Keep keyboard state separate from individual touch contacts so releasing one
// thumb never cancels an action that another finger is still holding.
export function createControls({canvas,keys,playing,inGarage,press,look,rotate,pause}){
 const joystick=document.getElementById('joy')
 const toggle=document.getElementById('inputMode')
 const pointers=new Map()
 const keyboard=new Set()
 let touch, mouseLocked=false, manual=false
 function setKey(key) {
  keys[key]=keyboard.has(key)||Array.from(pointers.values()).some(p=>p.key===key)
 }
 function clear(){
  pointers.clear()
  keyboard.clear()
  for(const k of Object.keys(keys))delete keys[k]
  joystick.firstElementChild.style.transform=''
 }
 function useTouch(enabled){
  if(touch===enabled)return
  touch=enabled
  clear()
  document.body.classList.toggle('mobile',touch)
  toggle.innerHTML=icon(touch?'touch':'keyboard')
  toggle.title=touch?'切換至鍵盤滑鼠':'切換至觸控操作'
  toggle.setAttribute('aria-label',toggle.title)
  if(touch&&document.pointerLockElement){
   mouseLocked=false
   document.exitPointerLock?.()
  }
 }
 useTouch(prefersTouch())
 toggle.onclick=()=>{
  manual=true
  useTouch(!touch)
 }
 function steer(e){
  const rect=joystick.getBoundingClientRect()
  const dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2
  const reach=Math.max(1,rect.width*.32)
  const scale=1/Math.max(reach,Math.hypot(dx,dy))
  keys.x=dx*scale;keys.z=-dy*scale
  joystick.firstElementChild.style.transform='translate('+keys.x*reach+'px,'+-keys.z*reach+'px)'
 }
 function down(e){
  if(e.target.closest('#inputMode'))return
  const button=e.target.closest('[data-key],#joy')
  const aiming=e.target===canvas
  const isMouse=e.pointerType==='mouse'
  // Keep a manual choice through menu interactions. The next gameplay
  // gesture (not synthetic mouse hover after a tap) selects the input again.
  if(aiming||button)manual=false
  if(!manual){
   if(!isMouse)useTouch(true)
   else if(aiming||e.target.closest('#start'))useTouch(false)
  }
  if(!playing()&&!(inGarage()&&aiming))return
  if((!button&&!aiming)||button?.disabled)return
  const owner=button||canvas
  let key=button===joystick?'stick':button?.dataset.key
  if(aiming&&playing()&&isMouse)key=e.button===2?'KeyF':'KeyJ'
  if(key==='stick'&&Array.from(pointers.values()).some(p=>p.key==='stick'))return
  pointers.set(e.pointerId,{key,owner,x:e.clientX,y:e.clientY})
  if(key==='stick')steer(e)
  else if(key){keys[key]=true;press(key)}
  if(aiming&&playing()&&isMouse){
   if(!document.pointerLockElement){
    // Dragging works even if an embedded browser disallows pointer lock.
    try{canvas.requestPointerLock?.()?.catch(()=>{})}catch{}
   }
  }else{
   // Safari may end a pointer before capture, so window also handles release.
   try{owner.setPointerCapture?.(e.pointerId)}catch{}
  }
 }
 function move(e){
  if(document.pointerLockElement===canvas&&playing()&&!touch){
   look(e.movementX,e.movementY)
   return
  }
  const p=pointers.get(e.pointerId)
  if(!p)return
  if(p.key==='stick'){steer(e);return}
  const dx=e.clientX-p.x,dy=e.clientY-p.y
  if(inGarage())rotate(dx)
  // Allow right-thumb aiming while holding down fire.
  if(playing()&&(p.owner===canvas||p.key==='KeyJ')){
   const sensitivity=touch?2:1.5
   look(dx*sensitivity,dy*sensitivity)
  }
  p.x=e.clientX;p.y=e.clientY
 }
 function release(e){
  const p=pointers.get(e.pointerId)
  if(!p||(e.type==='lostpointercapture'&&e.target!==p.owner))return
  pointers.delete(e.pointerId)
  if(p.key==='stick'){
   keys.x=keys.z=0
   joystick.firstElementChild.style.transform=''
  }else if(p.key)setKey(p.key)
 }
 document.addEventListener('pointerdown',down,true)
 window.addEventListener('pointermove',move)
 for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,release,true)
 document.addEventListener('pointerlockchange',()=>{
  const wasLocked=mouseLocked
  mouseLocked=document.pointerLockElement===canvas
  if(wasLocked&&!mouseLocked&&playing()&&!touch)pause()
 })
 canvas.oncontextmenu=e=>e.preventDefault()
 document.getElementById('hud').oncontextmenu=e=>e.preventDefault()
 window.addEventListener('orientationchange',clear)
 return {
  clear,
  get touch(){return touch},
  keyDown(k){
   if(!/^(Key[WASDCJFERXQG]|Digit[123]|Shift(Left|Right)|ControlLeft|Space|Arrow(Left|Right|Up|Down))$/.test(k))return
   manual=false
   useTouch(false)
   keyboard.add(k);keys[k]=true;press(k)
  },
  keyUp(k){
   if(keyboard.delete(k))setKey(k)
  }
 }
}
