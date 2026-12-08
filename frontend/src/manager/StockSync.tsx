import {useEffect,useState} from "react"
import {api} from "../main"
import "./stockSync.css"

export default function StockSync({guest,stock,onChange,busy}) {
  const [file,choose]=useState<File>()
  const [preview,review]=useState<any>()
  const [link,status]=useState<any>()
  const [key,show]=useState("")
  const [message,tell]=useState("")
  const [working,wait]=useState(false)
  const url="inventory/connection"

  useEffect(()=>{
    if(guest) return
    let closed=false
    function check(){
      if(!document.hidden) api(url).then(data=>{
        if(!closed) status(data)
      }).catch(()=>{if(!closed) status(null)})
    }
    check()
    const timer=setInterval(check,15000)
    return ()=>{closed=true;clearInterval(timer)}
  },[guest])

  async function connect(action:string) {
    if(action==="revoke" && !confirm("Stop accepting updates from this key?")) return
    wait(true)
    tell("")
    try {
      const response=await api(url,{action})
      show(response.token || "")
      status({connected:response.connected})
    } catch(error){tell(error.message)}
    finally{wait(false)}
  }

  async function upload(save:boolean) {
    if(!file) return
    wait(true)
    tell("")
    const form=new FormData()
    form.append("file",file)
    if(save) form.append("proof",preview.proof)
    try {
      const csrf=document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1] || ""
      const response=await fetch("/api/inventory/import",{method:"POST",body:form,headers:{"X-CSRFToken":csrf}})
      const result=await response.json()
      if(!response.ok) throw Error(result.detail || "Check the file and preview again.")
      if(!save){review(result);return}
      review(null)
      tell("Saved "+result.added+" events. Skipped "+result.skipped+" duplicates.")
      if(result.changes.some(c=>c.store===stock.store && c.family===stock.family)){
        const query=new URLSearchParams({store:String(stock.store),family:stock.family})
        const updated=await api("inventory?"+query).catch(()=>null)
        if(updated) onChange(updated)
      }
    } catch(error){review(null);tell(error.message)}
    finally{wait(false)}
  }

  return <section className="stockSync" aria-label="Inventory sync">
    <h3>Inventory sync</h3>
    <p>Start with a physical count per store and family. Sales and waste subtract units. Receipts and returns add units. A new count replaces the balance.</p>
    {guest && <p>Guest imports stay in this session. Sign in before connecting a POS.</p>}
    <details><summary>Import sales and counts from CSV</summary>
      <a href="/stock-template.csv" download>Download CSV template</a>
      <p>Use a unique ID per store and transaction line. Include the time zone. Up to 2,000 rows and 2 MB per file.</p>
      <code>opening-01,2025-01-01T09:00:00-05:00,1,DAIRY,count,125</code>
      <div><input type="file" accept=".csv" aria-label="Stock CSV" disabled={working} onChange={e=>{choose(e.target.files?.[0]);review(null);tell("")}}/>
      <button disabled={!file||working||busy} onClick={()=>upload(false)}>Preview CSV</button></div>
      {preview && <><p>{preview.added} new events · {preview.skipped} duplicates skipped</p>
        <div className="balances">{preview.changes.map(c=><p key={c.store+c.family}>Store {c.store} · {c.family} · {c.before??"No count"} → <b>{c.balance} units</b></p>)}</div>
        <button disabled={!preview.added||working||busy} onClick={()=>upload(true)}>Apply changes</button></>}
    </details>
    {!guest && <details><summary>Automatic POS updates · {link?.connected?"Key active":link?"Off":"Checking connection"}</summary>
      <p>Open Start-POS.cmd in the scripts folder. Paste the key into its prompt and leave it running. Export completed template files to the inbox shown there. Check the rejected folder for errors.</p>
      <p>For direct integration, send events to {location.origin}/api/inventory/pos with a Bearer key. <a href="/docs" target="_blank" rel="noreferrer">API guide</a></p>
      {link?.connected && <p>Last accepted batch · {link.last_received?new Date(link.last_received).toLocaleString():"Waiting for first batch"}</p>}
      {link && <button disabled={working} onClick={()=>connect(link.connected?"revoke":"create")}>{link.connected?"Revoke key":"Create POS key"}</button>}
      {key && <><p>Copy once. Keep this key private.</p><input aria-label="New POS key" readOnly value={key} onFocus={e=>e.target.select()}/><button onClick={()=>show("")}>Hide key</button></>}
    </details>}
    <div role="status">{working?"Working…":message}</div>
  </section>
}
