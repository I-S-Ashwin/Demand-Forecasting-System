import { chromium } from 'playwright'
const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
 const p=await browser.newPage({viewport:{width:1440,height:900}})
 p.on('pageerror',e=>console.log(e.message))
 await p.goto(process.env.APP_URL || 'http://127.0.0.1:8002/')
 await p.getByRole('button',{name:'Enter world'}).first().click()
 for(const name of ['Sofía','Mateo','Elena','Diego']){
   if(name!=='Sofía')await p.getByRole('button',{name,exact:true}).click()
   await p.locator('.portraitToggle').waitFor({timeout:45000})
   await p.waitForTimeout(1150)
   await p.locator('.preview canvas').screenshot({path:'qa/market-'+name+'.jpg'})
 }
 await p.locator('.portraitToggle').click()
 await p.waitForTimeout(1100)
 await p.locator('.preview canvas').screenshot({path:'qa/market-outfit.jpg'})
} finally {await browser.close()}
