// The game uses Pointer Events. Only cancel conflicting browser gestures,
// leaving those events and the bubbling touchend used to unlock audio intact.
export function protectViewport(){
  if(!navigator.maxTouchPoints && !('ontouchstart' in window))return

  const viewport=window.visualViewport
  const zoomed=()=>viewport?.scale>1.01
  const active={capture:true,passive:false}
  const passive={capture:true,passive:true}
  const cancel=e=>{if(e.cancelable)e.preventDefault()}
  let contact=null,lastTap=null
  function clear(){
    contact=null
    lastTap=null
  }

  // WebKit can start a gesture even when every control has touch-action:
  // none. If the browser is already enlarged, keep pinch-to-restore usable.
  function guardGesture(e){
    clear()
    if(!zoomed())cancel(e)
  }
  for(const type of ['gesturestart','gesturechange','gestureend']){
    document.addEventListener(type,guardGesture,active)
  }
  document.addEventListener('touchstart',e=>{
    if(e.touches.length!==1){clear();return}
    const t=e.touches[0]
    contact={id:t.identifier,x:t.clientX,y:t.clientY,time:e.timeStamp}
  },passive)
  function moved(t){
    return !contact || t.identifier!==contact.id ||
      Math.hypot(t.clientX-contact.x,t.clientY-contact.y)>12
  }
  document.addEventListener('touchmove',e=>{
    if(e.touches.length>1){
      guardGesture(e)
    }else if(moved(e.touches[0])){
      // Let a single finger scroll the hangar and help panels normally.
      clear()
    }
  },active)
  document.addEventListener('touchcancel',clear,passive)
  document.addEventListener('touchend',e=>{
    const t=e.changedTouches[0]
    if(e.touches.length || !t || moved(t) || e.timeStamp-contact.time>450){
      clear()
      return
    }
    contact=null
    const {clientX:x,clientY:y}=t
    const repeated=lastTap && e.timeStamp-lastTap.time<380 &&
      Math.hypot(x-lastTap.x,y-lastTap.y)<48
    lastTap={x,y,time:e.timeStamp}
    if(!repeated || !e.cancelable || e.defaultPrevented)return

    // Canceling touchend also suppresses the compatibility click. Reapply
    // just that action for a real button, never replay a gameplay pointer.
    cancel(e)
    const button=e.target.closest?.('button:not([data-key])')
    if(button && !button.disabled && button.contains(document.elementFromPoint(x,y))){
      button.click()
    }
  },active)
  document.addEventListener('dblclick',e=>{
    if(lastTap && e.timeStamp-lastTap.time<450)cancel(e)
  },active)
  window.addEventListener('blur',clear)

  // Safari's visualViewport.scale is read-only. When zoom escapes the
  // guards (e.g. a restored tab), keep this document's fixed game surface
  // inside the visible area without changing browser settings or a parent.
  if(!viewport)return
  const style=document.body.style
  let fitted=false,frame=0
  function fit(){
    frame=0
    if(zoomed()){
      const {offsetLeft,offsetTop,scale}=viewport
      style.transformOrigin='0 0'
      style.transform='translate('+offsetLeft+'px,'+offsetTop+'px) scale('+1/scale+')'
      fitted=true
    }else if(fitted){
      style.transform=''
      style.transformOrigin=''
      fitted=false
    }
  }
  function schedule(){
    if(!frame)frame=requestAnimationFrame(fit)
  }
  viewport.addEventListener('resize',schedule)
  viewport.addEventListener('scroll',schedule)
  window.addEventListener('pageshow',schedule)
  fit()
}
