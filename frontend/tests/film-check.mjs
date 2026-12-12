import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:0.6})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:8002/')
  await page.getByRole('button',{name:'Watch intro'}).first().click()
  await page.waitForSelector('.movie canvas',{timeout:60000})
  const seen=new Set()
  for(let i=0;i<7;i++){
    await page.waitForFunction(prev=>{
      const title=document.querySelector('.subtitle small')?.textContent
      return title && !prev.includes(title)
    },[...seen],{timeout:45000})
    const title=await page.locator('.subtitle small').innerText()
    seen.add(await page.locator('.subtitle small').textContent())
    console.log(i,title)
    await page.waitForTimeout(2400)
    await page.screenshot({path:'qa/market-scene'+i+'.jpg'})
  }
  await page.waitForSelector('.play canvas',{timeout:60000})
  assert.equal(seen.size,7)
  assert.deepEqual(errors,[])
  console.log('PASS')
} finally {await browser.close()}
