import {units} from "./DemandChart"

export default function InventoryFlow({result,day,dates,onSelect}) {
  const row=result.days[day-1]
  const first=result.days.findIndex(r=>r.lost>0)
  const arrival=result.days.findIndex(r=>r.received>0)
  return <div className="inventoryFlow">
    <label>Inspect a day
      <input type="range" min={1} max={16} value={day} aria-valuetext={dates[day-1]} onChange={e=>onSelect(+e.target.value)}/>
    </label>
    <div className="flowLinks">
      {arrival>=0 && <button onClick={()=>onSelect(arrival+1)}>Delivery · {dates[arrival]}</button>}
      {first>=0 ? <button onClick={()=>onSelect(first+1)}>First shortage · {dates[first]}</button> : <span>No shortages</span>}
    </div>
    <div className="dayAmounts">
      {["received","demand","sold","lost","stock"].map((key,i)=>
        <span key={key}>{["Received","Demand","Sold","Missed","Remaining"][i]}<b>{units(row[key])}</b></span>)}
    </div>
    {row.demand>0 && <>
      <div className="supplyBar"><i style={{width:100*row.sold/row.demand+"%"}}/></div>
      <span>{units(row.sold*100/row.demand)}% of demand served on {dates[day-1]}</span>
    </>}
  </div>
}
