import {chromium} from 'playwright-core'
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--no-sandbox']})
try{
const page=await browser.newPage({viewport:{width:1366,height:768}})
page.on('console',m=>console.log(m.text().slice(0,300)))
page.on('pageerror',e=>{console.error(e.stack);process.exitCode=1})
const snap=async(name,delay=400)=>{await page.waitForTimeout(delay);await page.screenshot({path:'/tmp/'+name+'.jpg',quality:88})}
if(process.env.OFFLINE)await page.setContent((await import('node:fs')).readFileSync('SKYRIFT.html','utf8'))
else await page.goto(process.env.URL||'http://localhost:3000')
await snap('menu')
if(process.argv[2])await (await import('./'+process.argv[2]+'.mjs')).default(page,snap)
}finally{await browser.close()}
