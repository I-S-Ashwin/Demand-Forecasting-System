import InventoryFlow from "./manager/InventoryFlow";
import Benchmark from "./manager/Benchmark";
import CostRange from "./manager/CostRange";
import StockRegister, {withStock} from "./manager/StockRegister";
import Dashboard from "./manager/Dashboard";
import Report, {LengthPicker,TabBar} from "./manager/Report";
import Artwork from "./Artwork";
import { useState, useEffect, useRef } from "react";
import * as charts from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import {
  ArrowRight,
  ArrowLeft,
  Play,
  Download,
  Check,
  RefreshCw,
} from "lucide-react";
import { api, scenario, terms } from "./main";
import { tone } from "./audio";
charts.use([
  LineChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer,
]);
const fmt = (x, n = 1) =>
  x == null
    ? "—"
    : Number(x).toLocaleString("en-US", { maximumFractionDigits: n });
const sum = (a) => a.reduce((s, v) => s + v, 0);
function Plot({ dates, lines, reduced, onSeries = null }) {
  const el = useRef(null);
  useEffect(() => {
    const chart = charts.init(el.current);
    chart.setOption({
      animation: !reduced,
      color: ["#76e2b7", "#ffb065", "#93baff", "#ed86a5", "#c3a5ff", "#ffdd72"],
      grid: { left: 58, right: 27, top: 54, bottom: 34 },
      tooltip: { confine:true, trigger: "axis", valueFormatter: (v) => fmt(v, 2) },
      legend: { type:"scroll", selectedMode: Object.keys(lines).length>1, pageTextStyle:{color:"#fff"}, textStyle: { color: "#dedfdc" }, top: 6 },
      xAxis: {
        type: "category",
        data: dates,
        boundaryGap: false,
        axisLabel: { color: "#acc1bd" },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#ffffff15" } },
        axisLabel: { color: "#acc1bd" },
      },
      series: Object.entries(lines).map(([name, data]: any, i) => ({
        name,
        type: "line",
        data,
        symbolSize: 6,
        showSymbol: dates.length <= 16,
        lineStyle: { width: i ? 2 : 3, type: i === 1 ? "dashed" : "solid" },
        areaStyle: i ? undefined : { opacity: 0.07 },
      })),
    });
    if (onSeries) chart.on("legendselectchanged", (event:any) => {
      const remaining = Object.keys(lines).filter(name => event.selected[name]);
      if (remaining.length) onSeries(remaining);
    });
    const resize = () => chart.resize();
    window.addEventListener("resize", resize);
    return () => {
      chart.dispose();
      window.removeEventListener("resize", resize);
    };
  }, [JSON.stringify(lines), JSON.stringify(dates), reduced, onSeries]);
  return <div className="plot" ref={el} />;
}
function Table({ data }) {
  if (!data.length) return <p>No completed orders yet.</p>;
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {Object.keys(data[0]).map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((r, i) => (
            <tr key={i}>
              {Object.values(r).map((v: any, j) => (
                <td key={j}>{typeof v === "number" ? fmt(v, 4) : v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Stats({ data }) {
  return (
    <div className="stats">
      {Object.entries(data).map(([k, v]: any) => (
        <div key={k}>
          <small>{k}</small>
          <strong>{v}</strong>
        </div>
      ))}
    </div>
  );
}
const tour = [
  [
    "Impact",
    "30s · Plan replenishment across Ecuador. Start with the weekly benchmark.",
  ],
  [
    "Patterns",
    "45s · Inspect the most recent 56 days and identify the demand pattern.",
  ],
  [
    "Forecast lab",
    "60s · Compare six models, then change recent sales and rescore.",
  ],
  [
    "Inventory",
    "60s · Replay actual sales, change the buffer and place an order.",
  ],
  ["History", "45s · Compare service, leftover stock and margin."],
  [
    "Impact",
    "45s · Weigh the service improvement against additional inventory.",
  ],
  ["Monitor", "15s · Recommend a pilot with real stock and cost data."],
];
export default function Lab({
  page,
  go,
  profile,
  q,
  Q,
  t,
  T,
  guide,
  G,
  save,
  busy,
  result,
  R,
  active,
  reduced,
}) {
  const [retry, retryRequest] = useState(0);
  const [catalogError, catalogFail] = useState("");
  const [feedback, inform] = useState("");
  useEffect(()=>{inform("")},[page]);
  const [meta, M] = useState<any>(),
    [baseForecast, D] = useState<any>(),
    [stock, setStock] = useState<any>(),
    [err, E] = useState(""),
    [loading, L] = useState(true);
  const [tab, openTab] = useState("Overview");
  const [days, setDays] = useState(30);
  const [longer, setLonger] = useState<any>();
  const report = page==="Dashboard" && tab!=="Store orders";
  const replay = q.mode === "Replay";
  const d = baseForecast && withStock(baseForecast, replay ? null : stock);
  // Store orders shows the 30 or 60-day forecast unless the inputs were changed.
  const wanted = page==="Dashboard" && !report && !replay && !q.change && baseForecast && !baseForecast.rolling ? days : 0;
  useEffect(()=>{
    setLonger(null)
    if(!wanted) return
    let closed=false
    api("report?"+new URLSearchParams({store:String(q.store),family:q.family,days:String(wanted)})).then(x=>{
      if(closed) return
      const {dates,forecast,last_week,weekday_mean}=x.upcoming
      setLonger({iso_dates:dates,dates:dates.map(day=>new Date(day+"T12:00:00").toLocaleDateString("en-GB",{day:"2-digit",month:"short"})),
        series:{Selected:forecast,"Last week":last_week,"Weekday mean":weekday_mean},score:x.test.scores.LightGBM})
    }).catch(e=>!closed && E(e.message))
    return ()=>{closed=true}
  },[wanted,q.store,q.family,retry])
  useEffect(()=>{
    if(!stock || replay || loading || busy || !["Dashboard","Inventory","Forecast lab","Patterns","Monitor"].includes(page)) return
    let cancelled=false
    const query=new URLSearchParams({store:String(stock.store),family:stock.family})
    async function sync(){
      if(document.hidden) return
      try {
        const latest=await api("inventory?"+query)
        if(!cancelled && (latest.version!==stock.version || latest.forecast_start!==stock.forecast_start)) applyStock(latest)
        if(!cancelled) inform(old=>old==="Stock refresh delayed. Retrying…"?"":old)
      } catch {
        if(!cancelled) inform("Stock refresh delayed. Retrying…")
      }
    }
    const timer=setInterval(sync,7000)
    window.addEventListener("focus",sync)
    return ()=>{cancelled=true; clearInterval(timer); window.removeEventListener("focus",sync)}
  },[stock,replay,loading,busy,page,profile.name])
  useEffect(()=>{
    if(!stock || !baseForecast?.rolling || replay || loading) return
    if(stock.version===baseForecast.rolling.stock_version && stock.forecast_start===baseForecast.iso_dates[0]) return
    let closed=false
    async function update(){
      try {
        const next=await api("forecast",q)
        if(!closed && next.rolling.stock_version===stock.version && next.iso_dates[0]===stock.forecast_start){
          D(next)
          R(null)
          inform("")
        }
      } catch {
        if(!closed) inform("Forecast refresh delayed. Retrying…")
      }
    }
    update()
    const timer=setInterval(update,7000)
    return ()=>{closed=true;clearInterval(timer)}
  },[stock,baseForecast,q,replay,loading])
  function applyStock(record) {
    setStock(record);
    R(null);
    V(0);
  }
  const [lines, S] = useState(q.mode==="Replay" ? ["Selected","actual","Last week"] : ["Selected", "Last week"]),
    [day, Y] = useState(16),
    [speed, V] = useState(0);
  useEffect(() => {
    catalogFail("");
    if (!meta) api("catalog").then(M).catch(e=>catalogFail(e.message));
  }, [retry]);
  useEffect(() => {
    let stale = false;
    L(true);
    E("");
    const id = setTimeout(
      () =>
        Promise.all([
          api("forecast", q),
          replay ? null : api("inventory?"+new URLSearchParams({store:String(q.store),family:q.family}))
        ]).then(([x, record]) => {
            if (!stale) {
              setStock(record);
              if (result && (result.stock_version ?? null) !== (record?.version || null)) R(null);
              D(x);
              L(false);
            }
          })
          .catch((e) => {
            if (!stale) { E(e.message); L(false); }
          }),
      190,
    );
    return () => {
      stale = true;
      clearTimeout(id);
    };
  }, [q, retry, profile.name, profile.authenticated]);
  useEffect(() => {
    if (!speed || day >= 16) {
      if (speed) V(0);
      return;
    }
    const id = setTimeout(() => Y(day + 1), 1000 / speed);
    return () => clearTimeout(id);
  }, [day, speed]);
  function change(k, v) {
    const next = { ...q, [k]: v };
    if (k === "mode") {
      next.change = 0;
      S(
        v === "Replay"
          ? ["Selected", "actual", "Last week"]
          : ["Selected", "Last week"],
      );
      T({ ...t, event: "Normal" });
    }
    inform("");
    if (next.lead + next.review > 16) {
      const other = k === "review" ? "lead" : "review";
      next[other] = 16 - v;
      inform("Adjusted " + other + " days to " + next[other] + " to fit the 16-day period.");
    }
    Q(next);
    R(null);
    V(0);
  }
  function reset() {
    V(0); Y(16); inform("Default inputs restored.");
    Q({...scenario});
    T(terms);
    S(["Selected", "Last week"]);
    R(null);
    E("");
  }
  function input(label, k, min, max, step = 1, term = false) {
    const value = term ? t[k] : q[k];
    return (
      <label>
        {label}
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            let n = Math.min(max, Math.max(min, +e.target.value));
            if (step === 1) n = Math.round(n);
            if (term) {
              T({ ...t, [k]: n });
              R(null);
            } else change(k, n);
          }}
        />
      </label>
    );
  }
  const scored = d && lines.filter((n) => d.series[n]);
  async function inspect(compare = false) {
    if (compare)
      S(["Selected", "Last week", "Weekday mean", "Ridge", "ARIMA", "SARIMA"]);
    const saved = await save({ action: "inspect", scenario: q, compare });
    if(saved) inform(compare ? "Six forecasts shown. Select a model below the chart to hide it." :
      page==="Patterns" ? "Pattern recorded for this player." : "Replay inspected and recorded.");
  }
  async function run() {
    const p = await save({ action: "play", scenario: q, terms: t,
      forecast_start:d.iso_dates[0], stock_version: d.recorded ? stock.version : null });
    if (p) {
      R(p.result);
      Y(reduced ? 16 : 1);
      V(reduced ? 0 : 4);
      tone(1040, 0.35);
      setTimeout(
        () =>
          document
            .getElementById("results")
            ?.scrollIntoView({ behavior: reduced ? "instant" : "smooth" }),
        80,
      );
    }
  }
  function openResults() {
    go("Inventory");
    requestAnimationFrame(()=>document.getElementById("results")?.scrollIntoView({block:"start"}));
  }
  function download() {
    const source = longer || d;
    const cols = Object.keys(source.series);
    const csv = [
      "Date," + cols.join(","),
      ...source.dates.map((date, i) =>
        [source.iso_dates[i], ...cols.map((k) => source.series[k][i])].join(","),
      ),
    ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = (replay ? "replay-" : "forecast-" + source.dates.length + "-days-store-") + q.store + "-" + q.family + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div className={page==="Dashboard" ? "lab storeDash" : "lab"}>
      {guide >= 0 && (
        <div className="guide">
          <Artwork name="Missions" />
          <span>
            {guide + 1}/7　{tour[guide][1]}
          </span>
          <button
            onClick={() => {
              if (guide === 6) G(-1);
              else {
                G(guide + 1);
                go(tour[guide + 1][0]);
              }
            }}
          >
            {guide === 6 ? "Finish" : "Next"}
            <ArrowRight />
          </button>
          <button onClick={()=>G(-1)}>Exit demo</button>
        </div>
      )}
      <div className="workspaceTitle">
        <div>
          <h2>{({Dashboard:"Demand forecasting dashboard", Inventory:"Inventory planner", History:"Order history",
            Patterns:"Demand patterns", Impact:"Forecast accuracy", Monitor:"Model status"})[page] || page}</h2>
          <p>{report ? "Favorita stores in Ecuador · 54 stores, 33 product groups" : page==="History" ? "Your last 30 simulated orders" : page==="Monitor" ? "Forecast service and training data" :
            page==="Impact" ? "Historical benchmark · 31 Jul – 15 Aug 2017" :
            replay ? "Historical replay · 31 Jul – 15 Aug 2017" : longer ? longer.dates.length+"-day forecast · "+longer.iso_dates[0]+" – "+longer.iso_dates.at(-1)+" · accuracy in the test "+Math.max(0,100-longer.score.wape).toFixed(1)+"%" :
            d?.iso_dates ? "16-day forecast · "+d.iso_dates[0]+" – "+d.iso_dates[15] : "16-day forecast"}</p>
        </div>
        <div className="workActions">
          {!report && ["Dashboard","Forecast lab","Inventory","Patterns"].includes(page) &&
          (JSON.stringify(q)!==JSON.stringify(scenario) || JSON.stringify(t)!==JSON.stringify(terms) || result ||
            (page==="Forecast lab" && lines.join()!=="Selected,Last week")) &&
            <button className="resetFilters" disabled={busy} onClick={reset}><RefreshCw /> Reset inputs</button>}
          {active && <button onClick={()=>go("play")}><ArrowLeft/>Store floor</button>}
          {page==="Dashboard" && !report && <button onClick={download} disabled={!d || loading || !!err || !!catalogError}><Download/>Forecast CSV</button>}
        </div>
      </div>
      {page==="Dashboard" && <TabBar tab={tab} open={openTab}/>}
      {feedback && !report && <div className="labFeedback" role="status">{feedback}</div>}
      {(err && !report) || catalogError ? (
        <div role="alert" className="labFeedback">Could not load data. {catalogError || err}
          <button onClick={()=>retryRequest(retry+1)}>Retry</button></div>
      ) : !meta || (!d && !report) ? (
        <p>Loading sales and model…</p>
      ) : report ? (
        <Report tab={tab} meta={meta} reduced={reduced} days={days} setDays={setDays} start={baseForecast?.iso_dates[0]+"-"+(stock?.version ?? "")}/>
      ) : (
        <>
          {["Dashboard", "Forecast lab", "Inventory", "Patterns"].includes(page) && (
            <>
              {wanted>0 && <LengthPicker days={days} setDays={setDays}/>}
              <div className="filters workFilters" inert={busy}>
                <label>
                  Store
                  <select
                    value={q.store}
                    onChange={(e) => change("store", +e.target.value)}
                  >
                    {meta.stores.map((s) => (
                      <option key={s.store_nbr} value={s.store_nbr}>
                        {s.store_nbr} · {s.city}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Family
                  <select
                    value={q.family}
                    onChange={(e) => change("family", e.target.value)}
                  >
                    {meta.families.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Period
                  <select
                    value={q.mode}
                    onChange={(e) => change("mode", e.target.value)}
                  >
                    <option value="Sandbox">Forecast</option>
                    <option value="Replay">Replay</option>
                  </select>
                </label>
                {page==="Dashboard" ? <div className="modeNote">{replay?"Compare predictions with recorded sales.":d.recorded?"Using recorded stock for these 16 days.":"Stock is estimated. Enter a count in Inventory."}{q.change!==0 && " · Adjusted "+q.change+"%"}</div> :
                !replay && input("Last 7 days · % change", "change", -100, 200)}
              </div>
              {page!=="Dashboard" && <p>
                {loading
                  ? "Recalculating…"
                  : replay
                    ? "Archived predictions made before the replay period. Actual sales are available."
                    : d?.rolling ? "Next 16 days from tomorrow in mainland Ecuador. Stock updates the recommended order."
                      : "The 16 days after the dataset ends. No actual sales were published for them. Choose Replay to compare with real sales."}
              </p>}
            </>
          )}
          {!replay && d?.rolling && !loading && ["Dashboard","Inventory","Forecast lab","Patterns"].includes(page) &&
            <p role="status" data-sales-days={d.rolling.sales_days}>
              <strong>{d.rolling.sales_days ? d.rolling.sales_days+" of 56 recent days reported" : "Historical estimate · no recent sales reported"}</strong>
              {d.rolling.sales_days<56 && " · Missing days use historical sales matched by weekday."}
              {d.rolling.today_reported && " Today’s sales may be incomplete."}
              {(d.rolling.stock_version!==stock?.version || d.iso_dates[0]!==stock?.forecast_start) && " Updating forecast…"}
            </p>}
          {loading && page==="Dashboard" && <p role="status">Updating forecast…</p>}
          <div className={loading ? "muted" : ""} inert={loading}>
            {page==="Dashboard" && !loading && <Dashboard data={d} longer={longer} wanted={wanted} q={q} terms={t} go={go} result={result} openResults={openResults}/>}
            {page === "Forecast lab" && (
              <>
                <Stats
                  data={{
                    "16-day units": fmt(sum(d.series.Selected)),
                    Pattern: d.pattern,
                    "Adaptive method": d.route,
                    "Order suggestion": fmt(d.plan.suggested_units),
                  }}
                />
                <section>
                  <div className="heading">
                    <h3>Daily demand · units</h3>
                    <button disabled={loading} onClick={download}>
                      <Download /> CSV
                    </button>
                  </div>
                  <Plot
                    dates={d.dates}
                    onSeries={S}
                    reduced={reduced}
                    lines={Object.fromEntries(
                      scored.map((k) => [k, d.series[k]]),
                    )}
                  />
                  <p>Choose models below. Keep at least one line visible.</p>
                  <div className="row chips">
                    {Object.keys(d.series).map((n) => (
                      <button
                        key={n}
                        className={scored.includes(n) ? "on" : ""}
                        aria-pressed={scored.includes(n)}
                        disabled={scored.length===1 && scored[0]===n}
                        title={scored.length===1 && scored[0]===n ? "Keep one model visible" : n}
                        onClick={() =>
                          S(
                            scored.includes(n)
                              ? scored.length === 1
                                ? scored
                                : scored.filter((k) => k !== n)
                              : [...scored, n],
                          )
                        }
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <p>
                    Selected is our LightGBM model. Families with no recent
                    sales get zero. Last week and Weekday mean are the simple
                    rules it has to beat.
                    {!replay && " Ridge, ARIMA and SARIMA are there for comparison. ARIMA follows recent changes and SARIMA adds the weekly pattern."}
                  </p>
                  <div className="row">
                    <button
                      disabled={loading || busy}
                      className="primary"
                      onClick={() => inspect(!replay)}
                    >
                      {replay ? "Inspect replay" : "Compare six models"}
                    </button>
                    <button onClick={() => go("Inventory")}>
                      Plan stock <ArrowRight />
                    </button>
                  </div>
                </section>
                <details>
                  <summary>All 12 methods we tested</summary>
                  <p>
                    Network scores across the June and July windows. Lower
                    NWRMSLE and WAPE are better. Boosted trees is LightGBM. It
                    had the best NWRMSLE, so the app uses it.
                  </p>
                  <Table data={meta.validation} />
                </details>
              </>
            )}
            {page === "Patterns" && (
              <>
                <Stats
                  data={{
                    Pattern: d.pattern,
                    "Days sold": d.count + " / 56",
                    ADI: fmt(d.adi, 3),
                    "CV²": fmt(d.cv, 3),
                  }}
                />
                <section>
                  <h3>Sales before the forecast</h3>
                  <Plot
                    reduced={reduced}
                    dates={d.history.map((_, i) => "D−" + (56 - i))}
                    lines={{ Units: d.history }}
                  />
                  <p>
                    ADI measures days per positive sale. CV² measures variation
                    in positive sales. Cutoffs of 1.32 and 0.49 separate the
                    four regular classes. Zero or one sale day has a separate
                    rule.
                  </p>
                  <button
                    disabled={loading || busy}
                    className="primary"
                    onClick={() => inspect()}
                  >
                    Inspect {d.pattern} <Check />
                  </button>
                  <p>Inspected · {profile.patterns.join(", ") || "None yet"}</p>
                </section>
                <section>
                  <h3>Adaptive routing</h3>
                  <p>
                    Switch methods only with 30 or more pairs and at least 1%
                    improvement. Inactive demand uses yesterday’s zero. Review
                    inactive and sparse families before ordering.
                  </p>
                  <Table data={meta.patterns} />
                </section>
              </>
            )}
            {page === "Inventory" && (
              <>
                {replay ? <p>Historical replay uses estimated stock. Choose Forecast to open your stock register.</p> :
                  stock && !loading && <StockRegister key={stock.store+"-"+stock.family} stock={stock}
                    onChange={applyStock} guest={!profile.authenticated} busy={busy}
                    refresh={()=>retryRequest(retry+1)}/>}
                <Stats
                  data={{
                    "Starting units": fmt(d.plan.on_hand),
                    "Reorder point": fmt(d.plan.reorder_point),
                    "Safety stock": fmt(d.plan.safety_stock),
                    "Suggested order": fmt(d.plan.suggested_units),
                  }}
                />
                <section>
                  <h3>Replenishment plan · {d.recorded ? "recorded stock" : "estimated stock"}</h3>
                  <p>
                    {d.plan.needs_review
                      ? "Manual review advised for sparse sales. "
                      : ""}
                    Buffer calibrated on 15–30 July. Lead plus review covers{" "}
                    {q.lead + q.review} days. The game continues through day 16.
                  </p>
                  <div className="filters workFilters" inert={busy}>
                    <label>
                      Order method
                      <select
                        value={q.method}
                        onChange={(e) => change("method", e.target.value)}
                      >
                        {["Selected", "Last week", "Weekday mean"].map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    {input("Lead days", "lead", 1, 15)}
                    {input("Review days", "review", 1, 15)}
                    {!d.recorded && input("Starting cover · days", "cover", 0, 60)}
                    <label>
                      Buffer percentile
                      <select
                        value={q.percentile}
                        onChange={(e) => change("percentile", +e.target.value)}
                      >
                        {[0, 0.8, 0.9, 0.95].map((n) => (
                          <option key={n} value={n}>
                            {n * 100}%
                          </option>
                        ))}
                      </select>
                    </label>
                    {input("Order · % of suggestion", "order", 0, 300, 1, true)}
                    {!replay && (
                      <label>
                        Event
                        <select
                          value={t.event}
                          onChange={(e) => {
                            T({ ...t, event: e.target.value });
                            R(null);
                          }}
                        >
                          {[
                            "Normal",
                            "Festival",
                            "Promotion",
                            "Rain",
                            "Late truck",
                          ].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  <details>
                    <summary>Illustrative unit costs and events</summary>
                    <div className="filters workFilters" inert={busy}>
                      {input("Selling price $", "price", 0, 10000, 0.1, true)}
                      {input("Purchase cost $", "cost", 0, 10000, 0.1, true)}
                      {input("Holding $ / day", "holding", 0, 100, 0.01, true)}
                      {input(
                        "Lost sale penalty $",
                        "penalty",
                        0,
                        10000,
                        0.1,
                        true,
                      )}
                      {input("Waste % / day", "spoilage", 0, 100, 0.1, true)}
                    </div>
                    <p>
                      Margin deducts the cost of sold and wasted units, holding
                      charges and shortage penalties. Leftover stock remains
                      inventory. Sandbox demand follows Selected. Festival adds
                      55%, promotion adds 30% and rain cuts 28% on days 6–10. A
                      late truck adds two days.
                    </p>
                  </details>
                  <button
                    className="primary"
                    disabled={busy || loading}
                    onClick={run}
                  >
                    Simulate {fmt((d.plan.suggested_units * t.order) / 100)}{" "}
                    units <Play size={16} />
                  </button>
                </section>
                {result && (
                  <section id="results">
                    <h3>
                      Day {day} / 16 · {d.dates[day - 1]}
                    </h3>
                    <div className="row chips">
                      {[0, 1, 4, 8].map((n) => (
                        <button
                          key={n}
                          className={speed===n ? "on" : ""}
                          aria-pressed={speed===n}
                          disabled={n===0 && speed===0}
                          onClick={() => {
                            if (day === 16 && n) Y(1);
                            V(n);
                          }}
                        >
                          {n ? n + "×" : "Pause"}
                        </button>
                      ))}
                      <button disabled={day===16} onClick={() => {V(0); Y(16)}}>Finish</button>
                    </div>
                    <InventoryFlow result={result} dates={d.dates} day={day} onSelect={value=>{V(0);Y(value)}}/>
                    <Plot
                      dates={d.dates}
                      reduced
                      lines={Object.fromEntries(
                        ["stock", "demand", "lost", "received"].map((k) => [
                          k,
                          result.days.slice(0, day).map((a) => a[k]),
                        ]),
                      )}
                    />
                    <h3>16-day outcome · simulated</h3>
                    <Stats
                      data={{
                        "Fill rate":
                          result.fill == null
                            ? "No demand"
                            : fmt(result.fill) + "%",
                        "Lost units": fmt(result.lost),
                        Waste: fmt(result.waste),
                        "Closing stock": fmt(result.stock),
                        "Revenue $": fmt(result.revenue),
                        "Purchase $": fmt(result.procurement),
                        "Margin $": fmt(result.margin),
                        Service:
                          result.fill == null
                            ? "—"
                            : result.fill >= 95
                              ? "Happy"
                              : result.fill >= 85
                                ? "Mixed"
                                : "Unhappy",
                      }}
                    />
                    <p>
                      {result.lost > 0
                        ? "Check the first shortage day. Earlier delivery can help before extra buffer does."
                        : "All demand served. Compare a smaller order to reduce leftover stock."}
                    </p>
                    <details>
                      <summary>Daily ledger</summary>
                      <Table
                        data={result.days.map((v, i) => ({
                          date: d.dates[i],
                          ...v,
                        }))}
                      />
                    </details>
                  </section>
                )}
              </>
            )}
            {page === "Impact" && (
              <>
                <Stats
                  data={{
                    Stores: 54,
                    Families: 33,
                    "Better than last week": "20.47%",
                    "Better than weekday mean": "7.53%",
                    "Target vs last week": "10%",
                  }}
                />
                <section>
                  <h3>Historical benchmark · 31 July – 15 August 2017</h3>
                  <p>
                    Repeated benchmark, previously seen in project development.
                    NWRMSLE weights perishables at 1.25 and other families at 1.
                    WAPE tracks absolute error relative to sales.
                  </p>
                  <Benchmark scores={meta.scores}/>
                  <details><summary>Full benchmark table</summary><Table data={meta.scores} /></details>
                  <p>
                    Adaptive beats last week but trails global LightGBM slightly
                    on NWRMSLE. The negative bias points to underforecasting.
                    Pilot both before rollout.
                  </p>
                </section>
                <section>
                  <h3>Service versus leftover inventory</h3>
                  <p>
                    At 7 days lead and 7 days review, moving Selected from no
                    buffer to the 90th percentile lifts simulated fill from
                    91.37% to 94.76% and leaves 1.57 million extra units.
                    Confirm shelf life, costs and real stock before adoption.
                  </p>
                  <details><summary>Service and stock by buffer setting</summary><Table data={meta.impact} /></details>
                </section>
                {meta.costs && <CostRange costs={meta.costs}/>}
              </>
            )}
            {page === "History" && (
              <section>
                <h3>Last 30 orders</h3>
                <Table
                  data={profile.history.map((r) => ({
                    Store: r.scenario.store,
                    Family: r.scenario.family,
                    Period: r.scenario.mode,
                    Source: r.stock_version ? "Recorded count" : "Estimate",
                    Method: r.scenario.method,
                    Event: r.terms.event,
                    Lead: r.scenario.lead,
                    Buffer: r.scenario.percentile,
                    Order: r.order,
                    "Fill %": r.fill,
                    Lost: r.lost,
                    Waste: r.waste,
                    Closing: r.stock,
                    "Margin $": r.margin,
                  }))}
                />
                <button className="primary" onClick={() => {R(null);V(0);Y(16);go("Inventory")}}>
                  New order <ArrowRight />
                </button>
              </section>
            )}
            {page === "Monitor" && (
              <>
                <section>
                  <h3>Model health</h3>
                  <p>
                    Forecast service {loading ? "checking" : "connected"} ·
                    Final training through 15 August 2017 · Policy trained
                    through {meta.policy.trained_through}. {d.rolling && <>Sales reported on {d.rolling.observed_days_364} of 364 days.
                    Missing days use matched historical weekdays. The original holiday calendar ends in 2017.</>}
                  </p>
                  <a href="/docs" target="_blank" rel="noreferrer">
                    API reference ↗
                  </a>
                </section>
                <section>
                  <h3>LightGBM split counts</h3>
                  <p>
                    How often each feature splits a tree. Counts describe model
                    use and do not establish cause.
                  </p>
                  {Object.entries(meta.importance)
                    .sort((a: any, b: any) => b[1] - a[1])
                    .map(([k, v]: any) => (
                      <div className="importance" key={k}>
                        <span>{k}</span>
                        <progress
                          max={Math.max(
                            ...(Object.values(meta.importance) as number[]),
                          )}
                          value={v}
                        />
                        {v}
                      </div>
                    ))}
                </section>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
