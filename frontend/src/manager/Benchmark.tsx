import {useState} from "react"
export default function Benchmark({scores}) {
  const [key,choose]=useState("WAPE %")
  const max=Math.max(...scores.map(r=>Math.abs(r[key])),.0001)
  return <div className="benchmark">
    <label>Compare forecast error
      <select value={key} onChange={e=>choose(e.target.value)}>
        <option value="WAPE %">Weighted absolute error (%)</option>
        <option value="NWRMSLE">Weighted log error</option>
        <option value="MAE">Mean absolute error (units)</option>
      </select>
    </label>
    <p>Shorter bars mean smaller errors. These results cover the full network.</p>
    {[...scores].sort((a,b)=>a[key]-b[key]).map(row=>
      <div key={row.Method}><span>{row.Method}</span>
        <i style={{width:(row[key]*100/max)+"%"}}/>
        <b>{row[key].toFixed(key==="NWRMSLE"?4:2)}{key==="WAPE %"?"%":""}</b>
      </div>)}
  </div>
}
