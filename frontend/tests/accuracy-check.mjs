import {chromium} from "playwright"

import assert from "node:assert/strict"

const root=process.env.APP_URL||'http://127.0.0.1:8002/'

const browser=await chromium.launch({channel:"chrome"})

try {

  const p=await browser.newPage({viewport:{width:1280,height:900}})

  const errors=[]

  p.on("pageerror",e=>errors.push(e.message))

  const response=p.waitForResponse(r=>r.url().includes("/api/accuracy?"))

  await p.goto(root+"?view=dashboard")
  await p.getByRole("button",{name:"Store orders",exact:true}).click()

  const res=await response

  const first=await res.json()

  assert(first.saved && first.rows.length===1,JSON.stringify(first))

  const chart=p.locator(".accuracy")

  await p.getByText("How close have past forecasts been?").click()
  await chart.getByText("forecast saved",{exact:false}).waitFor()

  assert.equal(first.days,0)

  const url=new URL(res.url())

  const longer=p.waitForResponse(r=>r.url().includes("lead=16"))

  await chart.locator("select").selectOption("16")

  const horizon=await (await longer).json()

  assert.equal(horizon.lead,16)

  assert.equal(Date.parse(horizon.rows[0].date)-Date.parse(first.rows[0].date),15*86400000)

  const more=await (await p.request.get(url.href)).json()

  assert.equal(first.saved,more.saved)

  assert.deepEqual(first.rows,more.rows)

  url.searchParams.set("lead","17")

  assert.equal((await p.request.get(url.href)).status(),422)

  // Visual test fixture only. Never seed sales or forecasts in a real account.

  await p.route("**/api/accuracy?*",route=>route.fulfill({json:{...first,days:2,wape:25,nwrmsle:.1937,rows:[

    {date:"2025-01-01",issued:"2024-12-31",forecast:12,actual:10,status:"scored",sales_days:55},

    {date:"2025-01-02",issued:"2025-01-01",forecast:3,actual:2,status:"scored",sales_days:56}

  ]}}))

  await chart.locator("select").selectOption("1")

  await chart.getByText("25.00%").waitFor()

  await chart.getByText("0.1937").waitFor()

  await chart.locator(".accuracyBars button").first().click()

  await chart.getByText(/Forecast 12 · Actual 10/).waitFor()

  for(const width of [1280,390,320]){

    await p.setViewportSize({width,height:850})

    await p.waitForTimeout(400)

    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))

  }

  assert.deepEqual(errors,[])

  console.log("PASS daily snapshot persistence, horizon selector, chart labels, scores and responsive dashboard")

}finally{await browser.close()}

