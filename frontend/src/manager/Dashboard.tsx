import {ArrowRight,PackageOpen,Truck,ChartColumn} from "lucide-react"
import DemandChart,{units,whole} from "./DemandChart"
import "./dashboard.css"
import Accuracy from "./Accuracy"

export default function Dashboard({data,q,terms,go,result,openResults}) {
  const {plan,series,dates}=data
  const total=series.Selected.reduce((a,b)=>a+b,0)
  const delivery=q.lead+(q.mode==="Sandbox" && terms.event==="Late truck"?2:0)
  const status=plan.needs_review?"Sales are irregular. Check before ordering.":
    plan.below_reorder_point?"Stock is running low":"Stock should last until the delivery"
  const tiles=[
    [PackageOpen,"In stock now",whole(plan.on_hand),data.recorded?"Recorded units":"Estimated units"],
    [ChartColumn,"Expected sales",whole(total),"Units over 16 days"],
    [Truck,"Delivery",dates[delivery] || "After these 16 days",delivery+" days after you order"]
  ] as const
  return <div className="managerBody">
    <div className="managerMetrics three">
      {tiles.map(([Icon,name,value,note])=><div key={name}><Icon/><span>{name}</span><strong>{value}</strong><span>{note}</span></div>)}
    </div>
    <div className="decisionGrid orderFirst">
      <div className="orderCard">
        <h3>Suggested order</h3>
        <div className="quantity">{whole(plan.suggested_units)} <span>units</span></div>
        <strong className="signal">{status}</strong>
        <p className="because">You need {whole(plan.target_stock)} units for the next {q.lead+q.review} days and have {whole(plan.on_hand)}.</p>
        <div className="stockMeter" aria-hidden="true"><i style={{width:Math.min(100,100*plan.on_hand/(plan.target_stock||1))+"%"}}/></div>
        <div className="stockNumbers"><span>Have {whole(plan.on_hand)}</span><span>Need {whole(plan.target_stock)}</span></div>
        <button className="primary" onClick={()=>go("Inventory")}>Review order <ArrowRight/></button>
        <p className="fine">Planning only. No purchase is sent.</p>
        <details><summary>How is this calculated?</summary>
          <p>We add up {q.method==="Selected"?"the forecast":"the "+q.method.toLowerCase()+" forecast"} for {q.lead+q.review} days ({units(plan.period_demand)} units) and {units(plan.safety_stock)} spare units in case sales run high. Then we take away what you have. Reorder when stock falls below {units(plan.reorder_point)}.</p>
        </details>
        {terms.order!==100 && <p>Current simulation uses {terms.order}% of the suggestion.</p>}
        {terms.event!=="Normal" && <p>Simulation event · {terms.event}. The chart shows the original forecast.</p>}
      </div>
      <DemandChart key={JSON.stringify(q)} data={data} arrival={delivery}/>
    </div>
    {result && <div className="lastRun"><strong>Last simulation</strong><span>{result.fill==null?"No demand":units(result.fill)+"% served"}</span><span>{whole(result.lost)} missed</span><span>{whole(result.stock)} left</span><button onClick={openResults}>View results <ArrowRight/></button></div>}
    {data.rolling && <details className="pastForecasts"><summary>How close have past forecasts been?</summary>
      <Accuracy key={q.store+"-"+q.family} store={q.store} family={q.family} revision={data.rolling.stock_version}/></details>}
  </div>
}
