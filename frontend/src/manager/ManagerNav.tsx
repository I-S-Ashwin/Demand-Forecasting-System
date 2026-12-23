import { useRef, useState, useEffect } from "react"
import { LayoutDashboard, ChartNoAxesCombined, Boxes, History, ChevronDown,
  Activity, ChartSpline, BookOpen, Target, Store, Trophy, Code, GraduationCap, Home } from "lucide-react"
import "./navigation.css"

const core = [
  ["Home", Home],
  ["Dashboard", LayoutDashboard], ["Forecast lab", ChartNoAxesCombined],
  ["Inventory", Boxes], ["History", History],
] as const

export default function ManagerNav({page, go, active}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const tools = [
    ["Patterns", "Demand patterns", ChartSpline],
    ["Impact", "Forecast accuracy", Target],
    ["Monitor", "Model status", Activity],
    ["Guide", "Guided demo", BookOpen],
    ["Tutorial", "Play tutorial", GraduationCap],
    [active ? "play" : "Character", active ? "Resume store" : "Enter world", Store],
    ["Achievements", "Achievements", Trophy],
  ] as const
  useEffect(()=>{
    if(!open) return
    function outside(e) {
      if (!box.current?.contains(e.target)) setOpen(false)
    }
    function escape(e) {
      if(e.key==="Escape"){setOpen(false);trigger.current?.focus()}
    }
    document.addEventListener("pointerdown",outside)
    document.addEventListener("focusin",outside)
    document.addEventListener("keydown",escape)
    return ()=>{
      document.removeEventListener("pointerdown",outside)
      document.removeEventListener("focusin",outside)
      document.removeEventListener("keydown",escape)
    }
  },[open])
  function visit(name) {
    setOpen(false)
    go(name)
  }
  return <div role="navigation" aria-label="Store management" className="workNav">
    {core.map(([name,Icon])=><button key={name} aria-current={page===name?"page":undefined}
      onClick={()=>visit(name)}><Icon/><span>{name}</span></button>)}
    <div className="workMenu" ref={box}>
      <button ref={trigger} aria-expanded={open} aria-controls="workTools"
        className={core.some(([id])=>id===page)?"":"reportActive"}
        onClick={()=>setOpen(!open)}><ChevronDown/>More</button>
      <div id="workTools" hidden={!open}>
        {tools.map(([id,label,Icon],index)=><button key={id}
          className={index===3?"split":""} aria-current={page===id?"page":undefined}
          onClick={()=>visit(id)}><Icon/>{label}</button>)}
        <a href="/docs" target="_blank" rel="noreferrer" onClick={()=>setOpen(false)}><Code/>API reference ↗</a>
      </div>
    </div>
  </div>
}
