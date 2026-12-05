import {useEffect,useState} from "react"
import {api} from "../main"
import {units} from "./DemandChart"
import "./accuracy.css"

const label = (day:string)=>new Date(day+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short"})
const states={partial:"Today · provisional",scored:"Scored",missing:"No sales report",pending:"Awaiting sales"}

export default function Accuracy({store,family,revision}) {
  const [lead,choose]=useState(1)
  const [report,setReport]=useState<any>()
  const [error,warn]=useState(false)
  const [day,select]=useState("")
  useEffect(()=>{
    let closed=false
    async function refresh(){
      if(document.hidden) return
      try{
        const query=new URLSearchParams({store:String(store),family,lead:String(lead)})
        const data=await api("accuracy?"+query)
        if(!closed){setReport(data);warn(false)}
      }catch{if(!closed) warn(true)}
    }
    refresh()
    const id=setInterval(refresh,30000)
    window.addEventListener("focus",refresh)
    return ()=>{closed=true;clearInterval(id);window.removeEventListener("focus",refresh)}
  },[store,family,lead,revision])
  const rows=report?.lead===lead ? report.rows : []
  const top=Math.max(1,...rows.map(r=>Math.max(r.forecast,r.actual??0)))
  const actuals=rows.filter(r=>r.actual!=null)
  const current=rows.find(r=>r.date===day) || actuals.at(-1) || rows.at(-1)
  return <section className="accuracy" aria-label="Forecast performance">
    <div className="accuracyTop"><div><h3>Forecast vs actual</h3>
      <p>Daily adaptive forecast · Last 30 completed days</p></div>
      <label>Forecast made <select value={lead} onChange={e=>{choose(+e.target.value);select("")}}>
        {Array.from({length:16},(_,i)=><option key={i} value={i+1}>{i+1} day{i?"s":""} ahead</option>)}
      </select></label>
    </div>
    {error && <p role="alert">Comparison unavailable. Retrying automatically.</p>}
    {report?.lead===lead ? <>
      <div className="scoreTiles">
        <div>WAPE<strong>{report.wape==null?"—":report.wape.toFixed(2)+"%"}</strong>Absolute error / sales</div>
        <div>NWRMSLE<strong>{report.nwrmsle==null?"—":report.nwrmsle.toFixed(4)}</strong>Weighted log error</div>
        <div>Days scored<strong>{report.days}</strong>{report.saved?"Today’s forecast saved":"No snapshot yet today"}</div>
      </div>
      {!report.days && <p>Scores start after the first forecast date with reported sales closes in Ecuador. Missing reports are excluded.</p>}
      {report.days>0 && report.wape==null && <p>WAPE is undefined because reported sales total zero.</p>}
      {current && <>
        <div className="accuracyKey"><span>Forecast</span><span>Actual sales</span> · Units</div>
        <div className="accuracyBars" aria-label="Daily sales comparison">
          {rows.map(r=>{
            const title=label(r.date)+" · Forecast "+units(r.forecast)+" · Actual "+(r.actual==null?"—":units(r.actual))
            return <button key={r.date} title={title} aria-label={title} aria-pressed={current.date===r.date}
              onClick={()=>select(r.date)} onFocus={()=>select(r.date)}>
              <span><i style={{height:100*r.forecast/top+"%"}}/>
              {r.actual!=null && <i style={{height:100*r.actual/top+"%"}}/>}</span>
              {label(r.date)}
            </button>
          })}
        </div>
        <p aria-live="polite"><b>{current.date}</b> · Forecast {units(current.forecast)} · Actual {current.actual==null?"—":units(current.actual)} · {states[current.status]}</p>
        <p>Saved {current.issued} with {current.sales_days}/56 recent days reported. Select a bar to inspect another date.</p>
      </>}
      <details><summary>How accuracy is measured</summary>
        <p>Lower scores are better. Each date uses one saved forecast at the selected lead. What-if changes and simulations are excluded. Actuals are recorded sales, including confirmed zeros. Today’s figures remain provisional until midnight in mainland Ecuador.</p>
        <p>NWRMSLE weights perishable families by 1.25 and others by 1. With one family the weight cancels out. Missing sales never count as zero.</p>
      </details>
    </> : !error && <p>Loading daily forecasts…</p>}
  </section>
}
