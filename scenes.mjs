import assert from 'node:assert/strict'
export default async function(page,snap){
 await page.setViewportSize({width:1120,height:630})
 await page.evaluate(async()=>{
  let last
  const engine=(await import('/src/engine.js')).createEngine(document.querySelector('canvas'))
  document.getElementById('hud').hidden=false
  document.body.dataset.mode='game'
  const keys={}
  const game=(await import('/src/game.js')).createGame(engine,keys,r=>last=r)
  const tick=n=>{for(let j=0;j<n;j++)game.update(.05)}
  window.shot=async(index)=>{
    game.reset(0)
    if(index>0&&index<4){
     game.navigate(index)
     tick(10)
     for(let j=0;j<420&&document.querySelector('#navigate').textContent.includes('取消');j++)tick(1)
    }
    if(index===4){
     keys.KeyC=true;tick(25);delete keys.KeyC
     game.press('KeyQ')
     tick(40)
     keys.KeyF=true;tick(5);delete keys.KeyF
    }
    if(index===5){
     game.reset(2)
     game.look(-235,70)
     keys.KeyJ=true;tick(39);delete keys.KeyJ
    }
    game.render(.016)
    return engine.renderer.domElement.toDataURL('image/jpeg',.92).split(',')[1]
  }
 })
 for(let i=0;i<=5;i++){
  const bytes=await page.evaluate(i=>window.shot(i),i)
  assert.ok(bytes.length>50000)
  ;(await import('node:fs')).writeFileSync('/tmp/scene'+i+'.jpg',Buffer.from(bytes,'base64'))
 }
}
