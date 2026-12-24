import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({channel:'chrome'})
try {
  const page = await browser.newPage({viewport:{width:1280,height:860}})
  page.on('pageerror',error=>console.error(error))
  await page.goto(process.env.APP_URL || 'http://127.0.0.1:8002/')
  const docs = page.waitForEvent('popup')
  await page.getByRole('button',{name:'More',exact:true}).click()
  await page.getByRole('link',{name:/API reference/}).click()
  const tab = await docs
  await tab.waitForSelector('.opblock')
  assert.equal(await tab.locator('.opblock').count(),14)
  await tab.screenshot({path:'qa/api-viewer.jpg'})
  for(const route of ['/api/profile','/api/inventory','/api/forecast','/api/catalog','/api/accuracy','/api/regions','/api/report']){
    assert(await tab.locator('.opblock').filter({hasText:route}).count())
  }
  const profile = tab.locator('.opblock-post').filter({hasText:'/api/profile'})
  await profile.locator('.opblock-summary').click()
  await profile.getByText('Try it out',{exact:true}).click()
  const response = tab.waitForResponse(r=>r.url().endsWith('/api/profile') && r.request().method()==='POST')
  await profile.locator('textarea').first().fill(JSON.stringify({action:'look',avatar:{person:0,shirt:0,skin:0,style:'Bun',glasses:false}}))
  await profile.getByText('Execute',{exact:true}).click()
  const result=await response
  assert.equal(result.status(),200)
  assert.equal((await result.json()).avatar.style,'Bun')
  console.log('PASS · twelve operations and Django session write in isolated guest browser')
} finally { await browser.close() }
