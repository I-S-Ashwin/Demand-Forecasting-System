import {chromium} from "playwright"
import assert from "node:assert/strict"
const browser=await chromium.launch({channel:"chrome"})
try {
  const p=await browser.newPage({viewport:{width:390,height:850}})
  const root=process.env.APP_URL || "http://127.0.0.1:8002/"
  const response=p.waitForResponse(r=>r.url().includes("/api/inventory?"))
  await p.goto(root+"?view=inventory")
  const {store,family}=await (await response).json()
  await p.locator(".stockSync summary").first().click()
  const header=await (await p.request.get(root+"stock-template.csv")).text()
  const file=header.trim()+"\na,2025-01-01T09:00:00Z,"+store+','+JSON.stringify(family)+",count,85\n"
  await p.getByLabel("Stock CSV").setInputFiles({name:"counts.csv",mimeType:"text/csv",buffer:Buffer.from(file)})
  await p.getByText("Preview CSV",{exact:true}).click()
  await p.getByText("Apply changes",{exact:true}).click()
  await p.getByText("85 units on hand",{exact:true}).waitFor()
  const csrf=(await p.context().cookies()).find(c=>c.name==="csrftoken").value
  const other=await p.request.post(root+"api/inventory",{headers:{"X-CSRFToken":csrf},data:{store,family,action:"sale",quantity:5,version:1}})
  assert.equal(other.status(),200)
  await p.getByText("80 units on hand",{exact:true}).waitFor({timeout:18000})
  await p.locator('[data-sales-days="1"]').waitFor({timeout:18000})
  const prediction=await (await p.request.post(root+"api/forecast",{data:{store,family}})).json()
  assert.equal(prediction.history.at(-1),5)
  assert.equal(prediction.plan.on_hand,80)
  assert.equal(prediction.iso_dates.length,16)
  const tomorrow=new Date(Date.now()+(24-5)*3600000).toISOString().slice(0,10)
  assert.equal(prediction.iso_dates[0],tomorrow)
  await p.getByText("Preview CSV",{exact:true}).click()
  await p.getByText(/0 new events/).waitFor()
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  console.log("PASS mobile CSV, cross-request automatic refresh and duplicate detection")
} finally {await browser.close()}
