import { useState } from "react"
import { api } from "../main"
import "./register.css"
import StockSync from "./StockSync"

const names = {count:"Physical count",return:"Return", receipt:"Receive stock", sale:"Record sale", waste:"Record waste"}
const precise = (n:number) => n.toLocaleString("en-US",{maximumFractionDigits:3})

export function withStock(forecast, stock) {
  if (stock?.balance == null) return forecast
  const plan = {...forecast.plan}
  plan.on_hand = stock.balance
  plan.suggested_units = Math.max(0, plan.target_stock - stock.balance)
  plan.below_reorder_point = stock.balance < plan.reorder_point
  return {...forecast, plan, recorded:true}
}

export default function StockRegister({stock,onChange,refresh,guest,busy}) {
  const [action,select] = useState("count")
  const [value,setValue] = useState("")
  const [message,tell] = useState("")
  const [saving,setSaving] = useState(false)
  const first = stock.balance == null
  const next = action==="count" ? +value : stock.balance + (action==="receipt"||action==="return"? +value : -value)
  async function submit(e) {
    e.preventDefault()
    if(saving || busy) return
    setSaving(true)
    try {
      const updated = await api("inventory",{
        store:stock.store,family:stock.family,version:stock.version,action,quantity:value
      })
      onChange(updated)
      setValue("")
      tell("Saved. Recorded balance is "+precise(updated.balance)+" units.")
    } catch (err) {
      tell(err.message)
    } finally {setSaving(false)}
  }
  return <><section className="register" aria-label="Stock register">
    <div className="registerHead">
      <div><h3>Stock register</h3>
        <span>Store {stock.store} · {stock.family}</span></div>
      <strong>{first ? "No count yet" : precise(stock.balance)+" units on hand"}</strong>
      <button disabled={saving||busy} onClick={refresh}>Refresh balance</button>
    </div>
    <p>{guest?"Guest entries belong to this browser session. Register to keep them.":"Entries are saved to your account."} Only saved counts, receipts, returns, sales and waste change this balance.</p>
    <form onSubmit={submit}>
      <label>Stock action
        <select value={action} disabled={first||saving||busy} onChange={e=>{select(e.target.value);setValue("");tell("")}}>
          {Object.entries(names).map(([k,title])=><option key={k} value={k}>{title}</option>)}
        </select>
      </label>
      <label>Units to record
        <input required type="number" inputMode="decimal" min={action==="count"?0:.001} max={100000000} step=".001" value={value}
          placeholder={first?"Enter initial count":"Enter units"} disabled={saving||busy} onChange={e=>{setValue(e.target.value);tell("")}}/>
      </label>
      <button className="primary" disabled={busy||saving||value===""||next<0}>{saving?"Saving…":"Save stock entry"}</button>
    </form>
    {value!=="" && <p>{next<0?"Insufficient recorded stock.":(action==="count"?"Replace balance with ":"New balance will be ")+precise(next)+" units."}</p>}
    <div role="status">{message}</div>
    {!first && <details>
      <summary>Recent stock entries · {stock.entries.length}</summary>
      <div className="scroll"><table>
        <thead><tr><th>Local time</th><th>Action</th><th>Units</th><th>Balance</th></tr></thead>
        <tbody>{stock.entries.map(r=><tr key={r.version}>
          <td>{new Date(r.occurred_at||r.recorded).toLocaleString()}</td><td>{names[r.action]} · {r.source} {r.event_id}</td>
          <td>{precise(r.quantity)}</td><td>{precise(r.balance)}</td>
        </tr>)}</tbody>
      </table></div>
    </details>}
    <p>{first?"The planner uses estimated starting stock until you save a count.":"The planner uses this balance against the rolling 16-day forecast. Simulations never change the register."}</p>
  </section><StockSync stock={stock} guest={guest} onChange={onChange} busy={busy||saving}/></>
}
