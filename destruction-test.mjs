import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'

export default async function(page){
 const errors=[]
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 await page.setViewportSize({width:960,height:540})
 await page.evaluate(async()=>{
  const {createEngine}=await import('/src/engine.js')
  const {createGame}=await import('/src/game.js')
  const engine=createEngine(document.querySelector('canvas'))
  const keys={}
  document.getElementById('hud').hidden=false
  document.body.dataset.mode='game'
  const game=createGame(engine,keys,()=>{})
  const reset=()=>{game.reset(2);game.look(-235,70)}
  reset()
  window.sample=(count,fire,restart,render)=>{
   if(restart)reset()
   game.look(0,0) // Keep the damaged facade in view after the last shot.
   keys.KeyJ=fire
   for(let i=0;i<count;i++)game.update(.05)
   const chunks=engine.world.children.flatMap(c=>c.children.filter(child=>child.isSkinnedMesh))
   if(render)game.render(.016)
   return {
    status:document.querySelector('#structure span').textContent,
    opacity:document.querySelector('#structure').style.opacity,
    pieces:chunks[0]?.skeleton.bones.length??0,
    frame:render?engine.renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1]:null
   }
  }
 })
 const step=async (name,count,fire=false,reset=false)=>{
  const {frame,...state}=await page.evaluate(args=>window.sample(...args),[count,fire,reset,!!name])
  if(name){
   assert.ok(frame.length>30000,'Missing frame at '+name)
   writeFileSync('/tmp/sky-'+name+'.jpg',Buffer.from(frame,'base64'))
  }
  console.log(name||'Reset check',state)
  return state
 }
 await step('intact',1)
 const hit=await step('breach',10,true)
 assert.match(hit.status,/結構強度/)
 assert.equal(hit.pieces,0)
 const split=await step('split',12,true)
 assert.equal(split.status,'建築倒塌')
 assert.ok(split.pieces>3)
 await step('collapse',12)
 await step('impact',15)
 const cleared=await step('ruins',85)
 assert.equal(cleared.pieces,0)
 // Restart in mid-collapse and check all transient rigs are detached.
 assert.ok((await step(null,22,true,true)).pieces>3)
 const fresh=await step('rebuilt',1,false,true)
 assert.equal(fresh.pieces,0)
 assert.equal(fresh.opacity,'0')
 assert.deepEqual(errors,[])
}
