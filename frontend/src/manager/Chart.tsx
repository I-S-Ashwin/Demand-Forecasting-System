import {useEffect,useRef,useState} from "react"
import * as charts from "echarts/core"
import {BarChart,HeatmapChart,LineChart} from "echarts/charts"
import {GridComponent,LegendComponent,MarkLineComponent,TooltipComponent,VisualMapComponent} from "echarts/components"
import {CanvasRenderer} from "echarts/renderers"
import {ChartColumn,Table2} from "lucide-react"

charts.use([BarChart,HeatmapChart,LineChart,GridComponent,LegendComponent,MarkLineComponent,TooltipComponent,VisualMapComponent,CanvasRenderer])

// Every method keeps its colour on all pages.
export const colour={LightGBM:"#22b07f","Last week":"#e07a35","Weekday mean":"#6a9df5",actual:"#fff9eb",quiet:"#4f7f73"}
const ink="#bcd5cd"

export const short=(v:number)=>Math.abs(v)>=1e9 ? (v/1e9).toFixed(2)+"B" : Math.abs(v)>=1e6 ? parseFloat((v/1e6).toFixed(v<1e7?2:1))+"M" : Math.abs(v)>=1e4 ? Math.round(v/1e3)+"K" :
  Math.abs(v)>=1e3 ? (v/1e3).toFixed(1)+"K" : String(Math.round(v*10)/10)
export const percent=(v:number|null,digits=1)=>v==null?"—":v.toFixed(digits)+"%"
export const niceDay=(iso:string)=>new Date(iso+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short"})

export const axis={
  text:{color:ink,fontSize:12,fontFamily:"Manrope Variable"},
  category:(data,extra={})=>({type:"category",data,axisTick:{show:false},axisLine:{lineStyle:{color:"#3b6d62"}},
    axisLabel:{color:ink,fontSize:12,fontFamily:"Manrope Variable"},...extra}),
  value:(format,extra={})=>({type:"value",splitNumber:4,splitLine:{lineStyle:{color:"#14493f"}},
    axisLabel:{color:ink,fontSize:12,fontFamily:"Manrope Variable",formatter:format},...extra}),
}

export function Chart({option,label,height=270,onPick=null,reduced=false}) {
  const box=useRef<HTMLDivElement>(null)
  const chart=useRef<any>(null)
  const pick=useRef<any>(onPick)
  pick.current=onPick
  useEffect(()=>{
    chart.current=charts.init(box.current)
    chart.current.on("click",e=>pick.current?.(e.name))
    const watch=new ResizeObserver(()=>chart.current?.resize())
    watch.observe(box.current!)
    return ()=>{watch.disconnect();chart.current.dispose();chart.current=null}
  },[])
  useEffect(()=>{
    chart.current.setOption({
      animation:!reduced,animationDuration:350,
      textStyle:{fontFamily:"Manrope Variable"},
      ...option,
      tooltip:{confine:true,backgroundColor:"#02211d",borderColor:"#3b6d62",textStyle:{color:"#fff9eb",fontSize:13},...option.tooltip},
    },true)
  },[option,reduced])
  return <div ref={box} role="img" aria-label={label} style={{height,cursor:onPick?"pointer":undefined}}/>
}

export function Card({title,note="",span=4,tag="",table=null,children}:any) {
  const [open,show]=useState(false)
  return <article className="card" style={{"--span":span} as any}>
    <div className="cardTop">
      <div><h3>{title}</h3>{note && <p>{note}</p>}</div>
      {tag && <span className="cardTag">{tag}</span>}
      {table && <button aria-pressed={open} aria-label={(open?"Show chart: ":"Show table: ")+title} title={open?"Show chart":"Show table"}
        onClick={()=>show(!open)}>{open?<ChartColumn/>:<Table2/>}</button>}
    </div>
    {open ? <div className="cardTable" tabIndex={0}><table><thead><tr>{table[0].map(x=><th key={x}>{x}</th>)}</tr></thead>
      <tbody>{table.slice(1).map((row,i)=><tr key={i}>{row.map((x,j)=><td key={j}>{x}</td>)}</tr>)}</tbody></table></div> : children}
  </article>
}
