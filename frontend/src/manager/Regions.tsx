import {useEffect,useState} from "react"
import {api} from "../main"
import {whole} from "./DemandChart"
import {niceDay} from "./Chart"
import "./regions.css"

function Change({value}) {
  if(value==null) return <span className="change">No sales last week</span>
  const size=Math.abs(value).toFixed(1)+"%"
  return <span className="change">{value>=0?"▲ ":"▼ "}{size} {value>=0?"above":"below"} last week’s pace</span>
}
const count=(stores)=>stores.length+(stores.length===1?" store":" stores")

export default function Regions({family,days}) {
  const [data,setData]=useState<any>()
  const [failed,fail]=useState(false)
  const [attempt,retry]=useState(0)
  useEffect(()=>{
    let closed=false
    setData(null)
    fail(false)
    api("regions?"+new URLSearchParams({days:String(days),...(family?{family}:{})}))
      .then(x=>!closed && setData(x)).catch(()=>!closed && fail(true))
    return ()=>{closed=true}
  },[family,days,attempt])
  const top=data ? Math.max(1,...data.states.map(s=>s.units)) : 1
  return <section className="regions" aria-label="Sales by region">
    <div className="regionTop">
      <div><h3>Expected sales by state</h3><p>{data ? niceDay(data.dates[0])+" to "+niceDay(data.dates[data.dates.length-1])+" "+data.dates[data.dates.length-1].slice(0,4)+". " : ""}Select a state to see its cities.</p></div>
    </div>
    {failed ? <p role="alert">Could not load regions. <button onClick={()=>retry(attempt+1)}>Retry</button></p> :
    !data ? <p role="status">Adding up all stores…</p> : <>
      <p className="regionTotal"><strong>{whole(data.units)}</strong> units across {count(data.stores)} <Change value={data.change}/></p>
      {data.states.map(s=><details key={s.state}>
        <summary><b>{s.state}</b><span className="regionBar"><i style={{width:100*s.units/top+"%"}}/></span><strong>{whole(s.units)}</strong></summary>
        <p>{count(s.stores)} · <Change value={s.change}/></p>
        <table><thead><tr><th>City</th><th>Stores</th><th>Units</th></tr></thead>
          <tbody>{s.cities.map(c=><tr key={c.city}><td>{c.city}</td><td>{c.stores.join(", ")}</td><td>{whole(c.units)}</td></tr>)}</tbody></table>
      </details>)}
    </>}
  </section>
}
