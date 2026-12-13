import assert from 'node:assert/strict'
export default async function(page,snap){
 const result=await page.evaluate(async()=>{
  const {createGame}=await import('/src/game.js')
  const {createEngine}=await import('/src/engine.js')
  const engine=createEngine(document.querySelector('canvas'))
  const keys={}
  let end,log=[]
  const game=createGame(engine,keys,r=>{end=r})
  const tick=n=>{for(let j=0;j<n;j++)game.update(.05)}
  const save=label=>{
   const {p,remaining,destination}=game.map()
   log.push([label,p.toArray().map(Math.round),remaining.map(a=>a.filter(x=>x>0).length),destination,document.querySelector('#shield span').textContent,document.querySelector('#health span').textContent,document.querySelector('#navigate').textContent])
  }
  game.reset(0);tick(5);save('start')
  game.press('KeyX');tick(10);save('eject')
  game.press('Digit2');tick(10);save('swap')
  keys.KeyC=true;tick(36);save('ground')
  delete keys.KeyC;keys.KeyF=true;tick(32);save('punch')
  delete keys.KeyF;keys.Space=true;tick(21);delete keys.Space;save('fly')
  game.reset(2)
  for(let i=0;i<4;i++){
   if(i){
    game.navigate(i)
    tick(8)
    for(let k=0;k<420&&document.querySelector('#navigate').textContent.includes('取消');k++)tick(1)
    save('reached '+i)
   }
   game.press('KeyQ');keys.KeyJ=true
   for(let k=0;k<640&&!game.map().complete(i)&&!end;k++){
    if(document.querySelector('#shield span').textContent==='0')game.press('KeyR')
    tick(1)
   }
   delete keys.KeyJ;tick(70);save('combat '+i)
  }
  const final=end
  end=null
  game.reset(1);tick(1800)
  return {log,final,defeat:end}
 })
 console.log(JSON.stringify(result))
 assert.equal(result.final?.result,'won')
 assert.equal(result.defeat?.result,'lost')
}
