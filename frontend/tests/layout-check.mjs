import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
const base=process.env.APP_URL || 'http://127.0.0.1:8002/'
const issues=[]
try{
 const p=await browser.newPage({viewport:{width:1360,height:860},deviceScaleFactor:.65})
 p.setDefaultTimeout(20000)
 p.on('pageerror',e=>issues.push(e.message))
 p.on('response',r=>{if(r.status()>=400)issues.push(r.status()+' '+r.url())})
 for(const view of ['','dashboard','forecast','patterns','inventory','impact','history','monitor']){
   await p.goto(base+(view?'?view='+view:''))
   await p.waitForSelector(view?'.lab section,.reportPage':'.hero')
   if(view==="forecast")await p.getByText("All 12 methods we tested",{exact:true}).click()
   await p.evaluate(()=>document.fonts.ready)
   for(const [width,height] of [[1440,900],[1211,810],[1081,810],[1024,768],[971,768],[768,1024],[390,844],[320,640]]){
     await p.setViewportSize({width,height})
     await p.waitForTimeout(190)
     const errors=await p.evaluate(()=>{
       const failures=[]
       if(document.documentElement.scrollWidth>innerWidth+1)failures.push('overflow '+document.documentElement.scrollWidth)
       for(const el of document.querySelectorAll('button,a[href]')){
         const r=el.getBoundingClientRect()
         if(!r.width || !r.height || el.disabled || el.closest('details:not([open])'))continue
         const name=el.getAttribute('aria-label')||el.title||el.textContent.trim()
         if(!name)failures.push('unnamed '+el.className)
         if((r.left< -1 || r.right>innerWidth+1) && !el.closest('.scroll'))failures.push('outside '+name)
       }
       return failures
     })
     if(errors.length){console.log(view,width,errors);issues.push([view,width,...errors])}
     if(width===390||width===1440)await p.screenshot({path:'qa/market-audit-'+(view||'home')+width+'.jpg',fullPage:!!view})
   }
   console.log(view||'home',issues.length)
 }
 await p.getByRole('button',{name:'More',exact:true}).click()
 await p.screenshot({path:'qa/market-tools.jpg'})
 await p.getByText('Demand patterns',{exact:true}).first().click()
 await p.waitForURL('**/?view=patterns')
 await p.getByRole('button',{name:'More',exact:true}).click()
 await p.mouse.click(18,152)
 assert.equal(await p.locator('#workTools').isVisible(),false)
 assert.deepEqual(issues,[])
 console.log('PASS')
} finally {await browser.close()}
