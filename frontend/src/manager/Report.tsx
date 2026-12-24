import {useEffect,useMemo,useState} from "react"
import {CircleCheck,CircleAlert,FilterX,Download,Expand} from "lucide-react"
import {api} from "../main"
import {whole} from "./DemandChart"
import Regions from "./Regions"
import {Card,Chart,axis,colour,niceDay,percent,short} from "./Chart"
import "./report.css"

export const tabs=["Overview","Model results","Sales history","Regions","Store orders"]
const weekdays=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]
const monthNames=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
const span=(dates:string[])=>niceDay(dates[0])+" to "+niceDay(dates[dates.length-1])+" "+dates[dates.length-1].slice(0,4)
const sum=(a:number[])=>a.reduce((x,y)=>x+y,0)
const nice=(name:string)=>(name.charAt(0)+name.slice(1).toLowerCase()).replace(/ i{1,3}$/,x=>x.toUpperCase())
const signed=(v:number|null)=>v==null?"—":(v>0?"+":v<0?"−":"")+Math.abs(v).toFixed(1)+"%"
const inputs={same_last:"Same weekday, last week",same_mean:"Same weekday, 4 weeks",mean_7:"Average, 7 days",mean_28:"Average, 28 days",
  mean_56:"Average, 56 days",days_sold:"Days with sales",spread_28:"Variation, 28 days",recent_change:"Recent change",year_ago:"Sales a year ago",
  year_available:"Has last year's sales",lead:"Days ahead",perishable:"Fresh product"}

export function TabBar({tab,open}) {
  return <div className="reportTabs" role="group" aria-label="Dashboard pages">
    {tabs.map(name=><button key={name} aria-pressed={tab===name} onClick={()=>open(name)}>{name}</button>)}
  </div>
}

export function LengthPicker({days,setDays}) {
  return <div className="lengths" role="group" aria-label="Forecast length">
    {[30,60].map(n=><button key={n} aria-pressed={days===n} onClick={()=>setDays(n)}>{n} days</button>)}
  </div>
}
const accuracy=(wape:number|null)=>wape==null?null:Math.max(0,100-wape)

function Kpi({name,value,note,good=null}:any) {
  return <div className="kpi"><span>{name}</span><strong>{value}</strong>
    <small className={good==null?"":good?"good":"watch"}>{good==null?null:good?<CircleCheck/>:<CircleAlert/>}{note}</small></div>
}

const legend={top:0,left:0,itemWidth:18,itemHeight:8,textStyle:axis.text}
const line=(name,data,color,extra={})=>({name,type:"line",data,symbol:"circle",symbolSize:7,showSymbol:false,
  lineStyle:{width:2.5,color},itemStyle:{color},...extra})

function daily(dates,rows,format,extra={}) {
  return {legend,grid:{left:52,right:18,top:36,bottom:26},
    tooltip:{trigger:"axis",valueFormatter:v=>v==null?"—":format(v)},
    xAxis:axis.category(dates.map(niceDay),{boundaryGap:false}),yAxis:axis.value(format),series:rows,...extra}
}
function bars(rows,format,{selected="",color=colour.LightGBM,left=130}={}) {
  const list=[...rows].reverse()
  return {grid:{left,right:58,top:4,bottom:4},tooltip:{trigger:"item",valueFormatter:format},
    xAxis:{type:"value",show:false,min:0},
    yAxis:axis.category(list.map(r=>r.name),{axisLine:{show:false},axisLabel:{...axis.text,width:left-12,overflow:"truncate"}}),
    series:[{type:"bar",barMaxWidth:18,data:list.map(r=>({value:r.value,itemStyle:{borderRadius:[0,4,4,0],
      color:r.color||(selected && selected!==r.name?colour.quiet:color)}})),
      label:{show:true,position:"right",color:"#fff9eb",fontSize:12,formatter:e=>format(e.value)}}]}
}

export default function Report({tab,meta,reduced,start,days,setDays}) {
  const [pick,choose]=useState({state:"",store:"",family:""})
  const [data,setData]=useState<any>()
  const [busy,wait]=useState(true)
  const [failed,fail]=useState(false)
  const [attempt,retry]=useState(0)
  useEffect(()=>{
    let closed=false
    wait(true);fail(false)
    const query=new URLSearchParams(Object.entries(pick).filter(([,v])=>v))
    query.set("days",String(days))
    if(tab==="Regions"){query.delete("state");query.delete("store")}
    api("report?"+query).then(x=>{if(!closed){setData(x);wait(false)}})
      .catch(()=>{if(!closed){fail(true);wait(false)}})
    return ()=>{closed=true}
  },[pick,attempt,start,days,tab==="Regions"])
  const filtered=Object.values(pick).some(Boolean)
  const shops=meta.stores.filter(s=>!pick.state || s.state===pick.state)
  const toggle=(key,value)=>choose(old=>({...old,[key]:old[key]===value?"":value,...(key==="state"?{store:""}:{})}))
  const place=pick.store?"Store "+pick.store+", "+meta.stores.find(s=>s.store_nbr===+pick.store)?.city:pick.state||"All 54 stores"
  const scope=place+" · "+(pick.family?nice(pick.family):"All products")

  function save() {
    const rows=[["Product","Expected units, "+span(data.upcoming.dates),"Units sold in test","WAPE %","Bias %","NWRMSLE","Better than last week %"],
      ...data.families.map(f=>[f.name,f.expected,f.sold,f.wape,f.bias,f.nwrmsle,f.better])]
    const a=document.createElement("a")
    a.href=URL.createObjectURL(new Blob([rows.map(r=>r.map(x=>x==null?"":'"'+x+'"').join(",")).join("\n")],{type:"text/csv"}))
    a.download="forecast-report-"+data.days+"-days.csv"
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
  return <div className="report">
    <div className="slicers">
      {tab!=="Sales history" && !data?.upcoming.live && <LengthPicker days={days} setDays={setDays}/>}
      {tab!=="Regions" && <><label>State<select aria-label="State" value={pick.state} onChange={e=>choose({...pick,state:e.target.value,store:""})}>
        <option value="">All states</option>{[...new Set<string>(meta.stores.map(s=>s.state))].sort().map(s=><option key={s}>{s}</option>)}
      </select></label>
      <label>Store<select aria-label="Store" value={pick.store} onChange={e=>choose({...pick,store:e.target.value})}>
        <option value="">All stores</option>{shops.map(s=><option key={s.store_nbr} value={s.store_nbr}>{s.store_nbr} · {s.city}</option>)}
      </select></label></>}
      <label>Product<select aria-label="Product" value={pick.family} onChange={e=>choose({...pick,family:e.target.value})}>
        <option value="">All products</option>{meta.families.map(f=><option key={f}>{f}</option>)}
      </select></label>
      <button disabled={!filtered} onClick={()=>choose({state:"",store:"",family:""})}><FilterX/>Clear filters</button>
      <button disabled={!data} onClick={save}><Download/>Export</button>
      {data && !data.upcoming.live && <a className="fullForecast" href={"/api/forecast.csv?days="+data.days} download title="All stores, products and days"><Download/>Full forecast</a>}
      <button className="fullScreen" onClick={()=>document.fullscreenElement?document.exitFullscreen():document.querySelector(".storeDash")?.requestFullscreen()}><Expand/>Full screen</button>
    </div>
    {failed && <p role="alert" className="reportNotice">Could not load the report. <button onClick={()=>retry(attempt+1)}>Retry</button></p>}
    {!data ? !failed && <p role="status" className="reportNotice">Loading the report…</p> :
      <div className={busy?"reportPage busy":"reportPage"} aria-busy={busy}>
        <p className="scope" aria-live="polite">Showing <b>{tab==="Regions"?"All 54 stores · "+(pick.family?nice(pick.family):"All products"):scope}</b></p>
        {tab==="Overview" ? <Overview {...{data,pick,toggle,reduced}}/> :
          tab==="Model results" ? <Results {...{data,meta,pick,toggle,reduced,filtered}}/> :
          tab==="Sales history" ? <History {...{data,pick,toggle,reduced}}/> :
          <div className="cards"><div className="regionCard"><Regions family={pick.family} days={days}/></div>
            <Card span={5} title="All stores" note={"Expected units for "+span(data.upcoming.dates)+", and scores in the final test"}>
              <div className="cardTable stores" tabIndex={0}><table><thead><tr><th>Store</th><th>Expected</th><th>WAPE</th><th>Bias</th><th>Better than last week</th></tr></thead>
                <tbody>{data.by_store.map(s=><tr key={s.name}><td>{s.name} · {meta.stores.find(x=>x.store_nbr===+s.name)?.city}</td><td>{short(s.expected)}</td>
                  <td>{percent(s.wape)}</td><td>{signed(s.bias)}</td><td>{s.better==null?"—":<span className={s.better>=0?"up":"down"}>{s.better>=0?"▲":"▼"} {Math.abs(s.better).toFixed(1)}%</span>}</td></tr>)}</tbody></table></div></Card></div>}
      </div>}
  </div>
}

function Overview({data,pick,toggle,reduced}) {
  const {upcoming,test,states,families,target}=data
  const ours=test.scores.LightGBM, rule=test.scores["Last week"], gain=test.better["Last week"]
  const total=sum(upcoming.forecast), before=sum(upcoming.last_week), pace=before?100*(total/before-1):null
  const peak=upcoming.forecast.indexOf(Math.max(...upcoming.forecast))
  const share=(rows)=>{const all=sum(rows.map(r=>r.expected));return all?100*rows[0].expected/all:0}
  const top=families.slice(0,10)
  const next=useMemo(()=>daily(upcoming.dates,[
    line("Forecast",upcoming.forecast,colour.LightGBM,{areaStyle:{color:colour.LightGBM,opacity:.09},showSymbol:upcoming.dates.length<20,
      markLine:upcoming.closed.includes(true)?{silent:true,symbol:"none",lineStyle:{color:"#8fb3a8",type:"dashed"},
        label:{formatter:"Stores closed",color:"#bcd5cd",position:"end",rotate:0,distance:-14,align:upcoming.closed.indexOf(true)>12?"right":"left",padding:[0,6]},data:[{xAxis:upcoming.closed.indexOf(true)}]}:undefined}),
    line("Repeat last week",upcoming.last_week,colour["Last week"],{lineStyle:{width:2,type:"dashed",color:colour["Last week"]}})
  ],short),[data])
  const checked=useMemo(()=>daily(test.dates,[line("Actual sales",test.actual,colour.actual),
    line("Our forecast",test.daily.LightGBM,colour.LightGBM,{lineStyle:{width:2.5,type:"dashed",color:colour.LightGBM}})],short),[data])
  const stateBars=useMemo(()=>bars(states.map(s=>({name:s.name,value:s.expected})),short,{selected:pick.state}),[data,pick.state])
  const productBars=useMemo(()=>bars(top.map(f=>({name:f.name,value:f.expected})),short,{selected:pick.family}),[data,pick.family])
  return <>
    <div className="kpis">
      <Kpi name={"Expected sales, "+span(upcoming.dates)} value={short(total)} note={pace==null?"No sales last week":signed(pace)+" vs last week's pace"}/>
      <Kpi name="Accuracy" value={percent(accuracy(ours.wape))} note={"100% minus WAPE, tested on "+upcoming.dates.length+" days"}/>
      <Kpi name="Better than repeating last week" value={percent(gain)} good={gain!=null && gain>=target} note={"Target "+target+"%"+(gain!=null && gain>=target?" · Met":" · Not met here")}/>
      <Kpi name="NWRMSLE (lower is better)" value={ours.nwrmsle.toFixed(4)} note={"Last week "+rule.nwrmsle.toFixed(4)}/>
      <Kpi name="WAPE (total error)" value={percent(ours.wape)} note={"Last week "+percent(rule.wape)}/>
      <Kpi name="Bias" value={signed(ours.bias)} note={ours.bias==null?"No sales in the test":ours.bias<0?"Forecasts a bit low":"Forecasts a bit high"}/>
    </div>
    <div className="cards">
      <Card span={8} title={"Expected sales, "+span(upcoming.dates)} note={upcoming.live?"Units per day, starting tomorrow":"Units per day, for the "+upcoming.dates.length+" days after the dataset ends"}
        table={[["Date","Forecast","Repeat last week"],...upcoming.dates.map((d,i)=>[niceDay(d),whole(upcoming.forecast[i]),whole(upcoming.last_week[i])])]}>
        <Chart reduced={reduced} height={285} option={next} label={"Forecast for 16 days, "+whole(total)+" units in total"}/></Card>
      <Card title="Key points">
        <ul className="points">
          <li><b>{niceDay(upcoming.dates[peak])}</b> is expected to be the busiest day, with {short(upcoming.forecast[peak])} units.</li>
          {!pick.state && !pick.store && states[0].expected>0 && <li><b>{states[0].name}</b> makes up {share(states).toFixed(0)}% of expected sales.</li>}
          {!pick.family && families[0].expected>0 && <li><b>{nice(families[0].name)}</b> is the biggest product group, with {share(families).toFixed(0)}%.</li>}
          {gain!=null && <li>In the final test our model was <b>{Math.abs(gain).toFixed(1)}% {gain>=0?"better":"worse"}</b> than repeating last week.</li>}
          {ours.bias!=null && Math.abs(ours.bias)>=1 && <li>It forecast <b>{Math.abs(ours.bias).toFixed(1)}% too {ours.bias<0?"little":"much"}</b> in total{ours.bias<0?", so keep some spare stock":""}.</li>}
          {upcoming.closed.includes(true) && <li>Stores are closed on <b>25 December</b>, and New Year's Day is usually very quiet.</li>}
        </ul>
        <p className="fineNote">{upcoming.live?"No current sales are connected, so these days are based on past sales, unless you record your own under Inventory.":
          "The dataset ends on 15 August 2017. Actual sales after that were never published, so we check the model on "+span(test.dates)+" instead."}</p>
      </Card>
      {data.lengths.length>1 && <Lengths data={data}/>}
      <Card title="Expected sales by state" note="Click a bar to filter" table={[["State","Units"],...states.map(s=>[s.name,whole(s.expected)])]}>
        <Chart reduced={reduced} height={350} option={stateBars} label="Expected sales by state" onPick={n=>toggle("state",n)}/></Card>
      <Card title="Top 10 products" note="Click a bar to filter" table={[["Product","Units"],...families.map(f=>[f.name,whole(f.expected)])]}>
        <Chart reduced={reduced} height={350} option={productBars} label="Expected sales of the ten biggest products" onPick={n=>toggle("family",n)}/></Card>
      <Card span={12} title="Did the forecast match real sales?" note={"Final test, "+span(test.dates)}
        table={[["Date","Actual","Forecast"],...test.dates.map((d,i)=>[niceDay(d),whole(test.actual[i]),whole(test.daily.LightGBM[i])])]}>
        <Chart reduced={reduced} height={350} option={checked} label="Actual sales against our forecast in the final test"/></Card>
    </div>
  </>
}

// The same scores for each forecast length, so a longer forecast can be judged fairly.
function Lengths({data}) {
  return <Card title="Accuracy by forecast length" note="Each length has its own model and test">
    <div className="cardTable"><table><thead><tr><th>Length</th><th>Accuracy</th><th>NWRMSLE</th><th>vs last week</th></tr></thead>
      <tbody>{data.lengths.filter(r=>r.days>16).map(r=><tr key={r.days} className={r.days===data.days?"on":""}><td>{r.days} days</td><td>{percent(accuracy(r.wape))}</td>
        <td>{r.nwrmsle.toFixed(4)}</td><td>{r.better.last==null?"—":<span className={r.better.last>=0?"up":"down"}>{r.better.last>=0?"▲":"▼"} {Math.abs(r.better.last).toFixed(1)}%</span>}</td></tr>)}</tbody></table></div>
    <p className="fineNote">The test periods differ, so small gaps between lengths don't mean much.</p></Card>
}

function Results({data,meta,pick,toggle,reduced,filtered}) {
  const {test,families,target}=data
  const names=["LightGBM","Weekday mean","Last week"]
  const ours=test.scores.LightGBM, last=test.better["Last week"], mean=test.better["Weekday mean"]
  const compared=useMemo(()=>daily(test.dates,[line("Actual sales",test.actual,colour.actual,{lineStyle:{width:3,color:colour.actual},showSymbol:test.dates.length<20}),
    ...names.map(n=>line(n,test.daily[n],colour[n],{lineStyle:{width:2,color:colour[n],type:n==="LightGBM"?"solid":n==="Last week"?"dashed":"dotted"}}))],short),[data])
  const score=useMemo(()=>bars(names.map(n=>({name:n,value:test.scores[n].nwrmsle,color:colour[n]})),v=>v.toFixed(4),{left:112}),[data])
  const error=useMemo(()=>daily(test.dates,names.map(n=>line(n,test.error[n],colour[n],{lineStyle:{width:2.5,color:colour[n],type:n==="LightGBM"?"solid":n==="Last week"?"dashed":"dotted"}})),v=>v.toFixed(0)+"%"),[data])
  const all=useMemo(()=>[...data.validation].sort((a,b)=>a.NWRMSLE-b.NWRMSLE).map(r=>({name:r.Method==="Boosted trees"?"LightGBM":r.Method,value:r.NWRMSLE,
    color:["Boosted trees","LightGBM"].includes(r.Method)?colour.LightGBM:colour.quiet})),[data])
  const methods=useMemo(()=>bars(all,v=>v.toFixed(4),{left:112}),[all])
  const used=useMemo(()=>{
    return data.importance.slice(0,8).map(([n,value])=>({name:inputs[n]||n[0].toUpperCase()+n.slice(1).replaceAll("_"," "),value}))
  },[data])
  const usedBars=useMemo(()=>bars(used,v=>v.toFixed(1)+"%",{left:165}),[used])
  const buffers=[0,.8,.9,.95]
  const served=(method)=>buffers.map(b=>meta.impact.find(r=>r.Method===method && r.Percentile===b)["Fill %"])
  const plans=[["Our model","Selected",colour.LightGBM],["Weekday mean","Weekday mean",colour["Weekday mean"]],["Last week","Last week",colour["Last week"]]]
  const fill=useMemo(()=>({legend,grid:{left:52,right:22,top:36,bottom:44},tooltip:{trigger:"axis",valueFormatter:v=>v.toFixed(2)+"%"},
    xAxis:axis.category(["None","80%","90%","95%"],{boundaryGap:false,name:"Past errors covered by spare stock",nameLocation:"middle",nameGap:28,nameTextStyle:axis.text}),
    yAxis:axis.value(v=>v+"%",{min:91,max:96}),
    series:plans.map(([n,key,c],i)=>line(n,served(key),c,{showSymbol:true,lineStyle:{width:2.5,color:c,type:["solid","dotted","dashed"][i]}}))}),[meta])
  const wide=filtered?"All stores":""
  const longest=Math.max(1,...families.map(f=>f.sold))
  return <>
    <div className="kpis">
      <Kpi name="Accuracy" value={percent(accuracy(ours.wape))} note={"100% minus WAPE, "+test.dates.length+" test days"}/>
      <Kpi name="Better than repeating last week" value={percent(last)} good={last!=null && last>=target} note={"Target "+target+"%"+(last!=null && last>=target?" · Met":" · Not met here")}/>
      <Kpi name="Better than the weekday mean" value={percent(mean)} note="A harder rule to beat"/>
      <Kpi name="NWRMSLE (lower is better)" value={ours.nwrmsle.toFixed(4)} note={"Weekday mean "+test.scores["Weekday mean"].nwrmsle.toFixed(4)}/>
      <Kpi name="WAPE (total error)" value={percent(ours.wape)} note={"Weekday mean "+percent(test.scores["Weekday mean"].wape)}/>
      <Kpi name="Bias" value={signed(ours.bias)} note={"Weekday mean "+signed(test.scores["Weekday mean"].bias)}/>
    </div>
    <div className="cards">
      <Card span={8} title="Final test: forecasts against real sales" note={"Units per day, "+span(test.dates)}
        table={[["Date","Actual",...names],...test.dates.map((d,i)=>[niceDay(d),whole(test.actual[i]),...names.map(n=>whole(test.daily[n][i]))])]}>
        <Chart reduced={reduced} height={300} option={compared} label="Daily sales and three forecasts in the final test"/></Card>
      <Card title="Final test score" note="NWRMSLE, lower is better"
        table={[["Method","NWRMSLE","WAPE","Bias"],...names.map(n=>[n,test.scores[n].nwrmsle.toFixed(4),percent(test.scores[n].wape),signed(test.scores[n].bias)])]}>
        <Chart reduced={reduced} height={150} option={score} label="Final test score of three methods"/>
        <p className="fineNote">LightGBM is our model. The weekday mean is the average of the last four matching weekdays.</p>
        <p className="fineNote">We had looked at part of this period in earlier versions, so the result still needs a check on new sales.</p></Card>
      <Card span={6} title="Error on each test day" note={"WAPE, lower is better. The last day is "+test.dates.length+" days ahead"}
        table={[["Date",...names],...test.dates.map((d,i)=>[niceDay(d),...names.map(n=>percent(test.error[n][i]))])]}>
        <Chart reduced={reduced} height={300} option={error} label="Error per test day for three methods"/></Card>
      <Card span={6} tag={wide} title="How we chose the model" note={"NWRMSLE of "+all.length+" methods, "+data.checked}
        table={[["Method","NWRMSLE"],...all.map(r=>[r.name,r.value.toFixed(4)])]}>
        <Chart reduced={reduced} height={300} option={methods} label={"Validation score of "+all.length+" methods. "+all[0].name+" is best."}/></Card>
      {data.lengths.length>1 && <Lengths data={data}/>}
      <Card span={8} title="Results by product" note="Final test. Click a product to filter. Scores for products that rarely sell can look extreme">
        <div className="cardTable tall" tabIndex={0}><table className="matrix"><thead><tr><th>Product</th><th>Units sold</th><th>WAPE</th><th>Bias</th><th>Better than last week</th></tr></thead>
          <tbody>{[...families].sort((a,b)=>b.sold-a.sold).map(f=><tr key={f.name} className={pick.family===f.name?"on":""}>
            <td><button aria-pressed={pick.family===f.name} onClick={()=>toggle("family",f.name)}>{f.name}</button></td>
            <td><i style={{width:48*f.sold/longest+"%"}}/><span>{short(f.sold)}</span></td><td>{percent(f.wape)}</td><td>{signed(f.bias)}</td>
            <td>{f.better==null?"—":<span className={f.better>=0?"up":"down"}>{f.better>=0?"▲":"▼"} {Math.abs(f.better).toFixed(1)}%</span>}</td></tr>)}</tbody></table></div></Card>
      <Card tag={wide} title="What the model looks at" note="How much each input improves the model, top 8"
        table={[["Input","Share"],...used.map(r=>[r.name,percent(r.value)])]}>
        <Chart reduced={reduced} height={340} option={usedBars} label="Inputs the model uses most often"/></Card>
      <Card tag="Simulated" title="Demand served with spare stock" note="All stores, 16-day test, delivery after 7 days"
        table={[["Spare stock",...plans.map(p=>p[0])],...buffers.map((b,i)=>[b?100*b+"%":"None",...plans.map(p=>percent(served(p[1])[i],2))])]}>
        <Chart reduced={reduced} height={290} option={fill} label="Share of demand served for each level of spare stock"/></Card>
      <Card tag="Assumed costs" title="What it could save" note="All stores, one 14-day cycle. The data has no prices">
        <div className="cardTable"><table><thead><tr><th>Compared with</th><th>Low</th><th>Medium</th><th>High</th></tr></thead>
          <tbody>{meta.costs.savings.map(r=><tr key={r["Compared with"]}><td>{r["Compared with"]}</td>{["Low","Medium","High"].map(k=><td key={k}>{(r[k]<0?"−$":"$")+whole(Math.abs(r[k]))}</td>)}</tr>)}
          <tr><td>Cost of a missed sale</td>{["Low","Medium","High"].map(k=><td key={k}>${meta.costs.cases[k].missed.toFixed(2)}</td>)}</tr>
          <tr><td>Cost of a leftover unit</td>{["Low","Medium","High"].map(k=><td key={k}>${meta.costs.cases[k].leftover.toFixed(2)}</td>)}</tr></tbody></table></div>
        <p className="fineNote">A minus means the simple rule was cheaper. The model clearly beats last week, but only about breaks even with the weekday mean. A pilot with real costs has to settle it.</p></Card>
    </div>
  </>
}

function History({data,pick,toggle,reduced}) {
  const {months,units,weekday}=data.history
  const year=sum(units.slice(-12)), before=sum(units.slice(-24,-12)), growth=before?100*(year/before-1):null
  const best=weekday.indexOf(Math.max(...weekday)), slow=weekday.indexOf(Math.min(...weekday))
  const families=[...data.families].sort((a,b)=>b.last_year-a.last_year), all=sum(families.map(f=>f.last_year))
  const label=m=>monthNames[+m.slice(5)-1]+" "+m.slice(0,4)
  const trend=useMemo(()=>({grid:{left:52,right:18,top:12,bottom:26},tooltip:{trigger:"axis",valueFormatter:short},
    xAxis:axis.category(months.map(label),{boundaryGap:false}),yAxis:axis.value(short),
    series:[line("Units sold",units,colour.LightGBM,{areaStyle:{color:colour.LightGBM,opacity:.09}})]}),[data])
  const week=useMemo(()=>({grid:{left:52,right:12,top:22,bottom:26},tooltip:{trigger:"item",valueFormatter:short},
    xAxis:axis.category(weekdays.map(d=>d.slice(0,3))),yAxis:axis.value(short),
    series:[{type:"bar",barMaxWidth:34,data:weekday.map((v,i)=>({value:v,itemStyle:{borderRadius:[4,4,0,0],color:i===best?colour.LightGBM:colour.quiet}})),
      label:{show:true,position:"top",color:"#fff9eb",fontSize:12,formatter:e=>short(e.value)}}]}),[data])
  const years=[...new Set<string>(months.map(m=>m.slice(0,4)))]
  const heat=useMemo(()=>({grid:{left:44,right:12,top:8,bottom:62},tooltip:{formatter:e=>label(months[e.data[3]])+"<br/><b>"+short(e.data[2])+"</b> units"},
    xAxis:axis.category(monthNames,{axisLine:{show:false}}),yAxis:axis.category(years,{inverse:true,axisLine:{show:false}}),
    visualMap:{dimension:2,min:Math.min(...units),max:Math.max(...units,1),orient:"horizontal",left:"center",bottom:0,itemHeight:150,itemWidth:12,calculable:false,
      text:["More","Less"],textStyle:axis.text,formatter:short,inRange:{color:["#0d4a40","#17755f","#2fae86","#a9f0d0"]}},
    series:[{type:"heatmap",itemStyle:{borderColor:"#073b34",borderWidth:2,borderRadius:3},data:months.map((m,i)=>[+m.slice(5)-1,years.indexOf(m.slice(0,4)),units[i],i])}]}),[data])
  const mix=useMemo(()=>bars(families.slice(0,10).map(f=>({name:f.name,value:all?100*f.last_year/all:0})),v=>v.toFixed(1)+"%",{selected:pick.family}),[data,pick.family])
  return <>
    <div className="kpis">
      <Kpi name="Units sold since 2013" value={short(sum(units))} note="Up to July 2017"/>
      <Kpi name="Last 12 months" value={short(year)} note="August 2016 to July 2017"/>
      <Kpi name="Change from the year before" value={signed(growth)} note="Some stores opened during this time"/>
      <Kpi name="Busiest weekday" value={weekdays[best]} note={weekday[slow]>0?Math.round(100*(weekday[best]/weekday[slow]-1))+"% above "+weekdays[slow]+", last 52 weeks":"Average, last 52 weeks"}/>
      <Kpi name="Biggest product" value={<span className="long">{nice(families[0].name)}</span>} note={all?percent(100*families[0].last_year/all)+" of units":"No sales"}/>
    </div>
    <div className="cards">
      <Card span={8} title="Units sold per month" note="January 2013 to July 2017" table={[["Month","Units"],...months.map((m,i)=>[label(m),whole(units[i])])]}>
        <Chart reduced={reduced} height={300} option={trend} label="Units sold per month"/></Card>
      <Card title="Average day of the week" note="Last 52 weeks" table={[["Weekday","Units per day"],...weekdays.map((d,i)=>[d,whole(weekday[i])])]}>
        <Chart reduced={reduced} height={300} option={week} label={"Average sales per weekday. "+weekdays[best]+" is the busiest."}/></Card>
      <Card span={7} title="Which months sell most?" note="Brighter means more units">
        <Chart reduced={reduced} height={310} option={heat} label="Units sold for each month and year"/></Card>
      <Card span={5} title="Top 10 products" note="Share of units, last 52 weeks. Click to filter" table={[["Product","Units"],...families.map(f=>[f.name,whole(f.last_year)])]}>
        <Chart reduced={reduced} height={310} option={mix} label="Share of units for the ten biggest products" onPick={n=>toggle("family",n)}/></Card>
    </div>
  </>
}
