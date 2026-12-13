import assert from 'node:assert/strict'

// Exercise render-target changes in both directions, including switching
// between the hangar camera and the game camera in a single WebGL context.
export default async function(page,snap){
 const errors=[]
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
 const click=selector=>page.locator(selector).click()
 const loaded=()=>page.locator('#load').waitFor({state:'hidden'})
 await page.setViewportSize({width:844,height:475})
 await click('#garage')
 await page.locator('#hangar').waitFor()
 await loaded()
 await snap('suit')
 await click('#equip')
 await click('#start')
 await page.locator('#hud').waitFor()
 await loaded()
 const quality=page.locator('#actions button').filter({hasText:'畫質'})
 for(const [from,to] of [['自動','流暢'],['流暢','細緻'],['細緻','自動']]){
  await page.keyboard.press('p')
  await quality.waitFor()
  assert.ok((await quality.textContent()).includes(from))
  await quality.click()
  assert.ok((await quality.textContent()).includes(to))
  if(to==='細緻')await snap('quality-panel')
  await page.keyboard.press('p')
  await page.locator('#overlay').waitFor({state:'hidden'})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  await snap('quality-'+to)
  const ok=await page.evaluate(()=>!document.getElementById('world').getContext('webgl2').isContextLost())
  assert.equal(ok,true)
 }
 assert.deepEqual(errors,[])
 console.log('Hangar and graphics settings passed')
}
