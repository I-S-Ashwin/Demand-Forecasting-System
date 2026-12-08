import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({channel:'chrome'})
try {
  const p = await browser.newPage()
  const root = process.env.APP_URL || 'http://127.0.0.1:8002/'
  const errors=[]
  p.on('pageerror',error=>errors.push(error.message))
  await p.goto(root+'?view=inventory')
  const stock = p.locator('.register')
  await stock.waitFor()
  async function record(action, quantity, balance) {
    if(action!=='count')await stock.locator('select').selectOption(action)
    await stock.locator('input').fill(String(quantity))
    await stock.getByText('Save stock entry').click()
    await stock.getByText(balance+' units on hand',{exact:true}).waitFor()
  }
  await record('count',240,240)
  await record('receipt',80,320)
  await record('sale',29,291)
  await record('waste',2,289)
  await p.reload()
  await stock.getByText('289 units on hand',{exact:true}).waitFor()
  await stock.locator('summary').click()
  assert.equal(await stock.locator('tbody tr').count(),4)
  await stock.screenshot({path:'qa/recorded-stock.jpg'})
  const submit = p.waitForResponse(r=>r.url().endsWith('/api/profile') && r.request().method()==='POST')
  await p.getByRole('button',{name:/Simulate/}).click()
  const {result}=await (await submit).json()
  assert.equal(result.starting_stock,289)
  assert.equal(result.stock_version,4)
  const url=root+'api/inventory?store=1&family=DAIRY'
  assert.equal((await (await p.request.get(url)).json()).balance,289)
  const separate=await browser.newContext()
  assert.equal((await (await separate.request.get(url)).json()).balance,null)
  await separate.close()
  const csrf=(await p.context().cookies()).find(c=>c.name==='csrftoken').value
  for(const [version,quantity,status] of [[3,1,409],[4,400,400],[4,-1,400]]){
    const r=await p.request.post(root+'api/inventory',{headers:{'X-CSRFToken':csrf},
      data:{action:'sale',quantity,version,store:1,family:'DAIRY'}})
    assert.equal(r.status(),status)
  }
  assert.equal((await (await p.request.get(url)).json()).balance,289)
  await p.getByRole('button',{name:'Dashboard',exact:true}).click()
  await p.getByRole('button',{name:'Store orders',exact:true}).click()
  await p.getByText('Recorded units').waitFor()
  await p.locator('.filters select').nth(2).selectOption('Replay')
  await p.getByText('Estimated units').waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS · recorded stock, refresh, sale, receipt, waste, stale writes, negative stock, simulation isolation, session isolation and replay')
} finally {await browser.close()}
