import {useState} from "react"
import {ChevronLeft, ChevronRight} from "lucide-react"

export const units = (v:number) => v.toLocaleString("en-US",{maximumFractionDigits:1})
export const whole = (v:number) => Math.round(v).toLocaleString("en-US")
export default function DemandChart({data,arrival}) {
  const {dates,series}=data
  const values:number[]=series.Selected
  const [comparison,compare]=useState(series.actual ? "actual" : "Last week")
  const [day,select]=useState(values.indexOf(Math.max(...values)))
  const other=series[comparison]
  const top=Math.max(1,...values,...other)
  const label=comparison==="actual"?"Actual sales":comparison
  return <div className="demandCard">
    <div className="chartHead">
      <h3>Expected sales each day</h3>
      <select aria-label="Compare forecast with" value={comparison} onChange={e=>compare(e.target.value)}>
        {["actual","Last week","Weekday mean"].filter(k=>series[k]).map(k=>
          <option key={k} value={k}>vs {k==="actual"?"actual sales":k.toLowerCase()}</option>)}
      </select>
    </div>
    <div className="graphKey"><span>Forecast</span><span>{label}</span><span>Delivery</span></div>
    <div className="plotArea">
      <div className="ticks">{[1,.75,.5,.25,0].map(n=><span key={n}>{units(n*top)}</span>)}</div>
      <div className={values.length>20?"barGroup many":"barGroup"} role="group" aria-label="Choose a date to inspect demand in units">
        {values.map((v,i)=><button key={dates[i]} aria-pressed={day===i}
          aria-label={dates[i]+", forecast "+units(v)+", "+label+" "+units(other[i])+(arrival===i?", delivery":"")}
          className={i===arrival?"arrival":""} onClick={()=>select(i)}
          onFocus={()=>select(i)}>
          <i style={{height:(100*v/top)+"%"}}/><i style={{height:(100*other[i]/top)+"%"}}/>
          <span>{values.length<20 || i%5===0 ? dates[i].split(" ")[0] : ""}</span>
        </button>)}
      </div>
    </div>
    <div className="readout" aria-live="polite">
      <button aria-label="Previous day" disabled={!day} onClick={()=>select(day-1)}><ChevronLeft/></button>
      <strong>{dates[day]}{day===arrival?" · Delivery":""}</strong>
      <span>Forecast <b>{units(values[day])}</b></span>
      <span>{label} <b>{units(other[day])}</b></span>
      <button aria-label="Next day" disabled={day===values.length-1} onClick={()=>select(day+1)}><ChevronRight/></button>
    </div>
    <details><summary>Daily units table</summary><table><thead><tr><th>Date</th><th>Forecast</th><th>{label}</th></tr></thead>
      <tbody>{dates.map((date,i)=><tr key={date}><td>{date}</td><td>{units(values[i])}</td><td>{units(other[i])}</td></tr>)}</tbody></table></details>
  </div>
}
