import Artwork from "./Artwork";
import { useEffect, useRef, useState, lazy, Suspense } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Volume2,
  VolumeX,
  RotateCcw,
  X,
  Truck,
  Target,
  Maximize2,
  MapPin,
  MousePointerClick,
  Trophy,
  ChevronDown,
  Lightbulb,
} from "lucide-react";
import { api, scenario, terms } from "./main";
import { narrate, stopNarration, unlockVoice } from "./audio";
import "./tutorial.css";
const Floor = lazy(() => import("./Scene"));
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const steps = ["Enter", "Terminal", "Forecast", "Order", "Delivery", "Results"];
const scripts = {
  24: "You ran short. The smaller truckload left too little dairy for the last few days. Select Try a larger order.",
  7: "Welcome to your first shift. Hold the up arrow to walk through the entrance. Or choose Take me inside.",
  8: "You’re in. Now select Find the terminal.",
  9: "This is the checkout screen. Click Open terminal or press the E key to see your forecast.",
  10: "Gold repeats last week’s sales. Green shows the forecast for the next sixteen days. Select Plan my order.",
  11: "Your delivery arrives on day eight. Choose an order size. For your first try, click Suggested.",
  12: "Now select Run 16 days. Watch how your order affects the stock on the shelf.",
  13: "Here’s your stock at the end of day seven. Click Day 8 to see what changes when the truck arrives.",
  14: "Compare the stock before and after delivery. Select Visit my shelf to see your order in the store.",
  15: "Compare the stock before and after delivery. Select Open inventory to explore the full simulation.",
  16: "Your job is to keep dairy on the shelves for sixteen days. Try to serve at least 95% of demand. Select Start shift when you’re ready.",
  17: "You ran short. The order covers fourteen days, but the shift lasts sixteen. Select Try a larger order to cover the gap.",
  18: "Mission complete. You met your target. Check the stock left over, then choose where to go next.",
  19: "Each pair of bars represents one day. The taller the green bar, the more dairy you expect to sell. Choose a day to see the numbers.",
  20: "You start with stock already on the shelf. The order is extra stock that arrives on day eight. A larger order can prevent shortages, but it can also leave more behind.",
  21: "Sales reduce your stock each day. The rise on day eight is your delivery. When the line reaches zero, the shelf is empty.",
  22: "Select Larger to bring in more dairy. Then run the same sixteen days again.",
  23: "Here’s your delivery. Select See results to find out how many customers you could serve.",
};
function Bars({ data, expanded = false }) {
  const [day, pick] = useState(0);
  const gold = data.series["Last week"],
    green = data.series.Selected,
    peak = Math.max(1, ...gold, ...green);
  return (
    <div className="fw-bars">
      <div className="fw-key">
        <span>Last week</span>
        <span>Forecast</span>
      </div>
      <div className="fw-barsGrid">
        {green.map((v, i) => (
          <button
            type="button"
            key={i}
            aria-label={
              "Day " +
              (i + 1) +
              ", last week " +
              fmt(gold[i]) +
              ", forecast " +
              fmt(v)
            }
            aria-pressed={day === i}
            onClick={() => pick(i)}
          >
            <i style={{ height: (gold[i] * 100) / peak + "%" }} />
            <i style={{ height: (v * 100) / peak + "%" }} />
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
      <div className="fw-read" aria-live="polite">
        <b>
          Day {day + 1} · {data.dates[day]}
        </b>
        <span>{fmt(gold[day])} last week</span>
        <strong>{fmt(green[day])} forecast</strong>
      </div>
      {expanded && (
        <p>
          Select a pair of bars to read that day’s estimate. Day {day + 1} is
          expected to sell {fmt(Math.abs(green[day] - gold[day]))}{" "}
          {green[day] >= gold[day] ? "more" : "fewer"} units than the same
          weekday last week.
        </p>
      )}
    </div>
  );
}
function Stock({ result, day, pick }) {
  const max = Math.max(...result.days.map((d) => d.stock), 1);
  const today = result.days[day - 1];
  return (
    <div className="fw-stock">
      <div className="fw-key">
        <span>Units left at closing</span>
        <span>
          <Truck /> Delivery on day 8
        </span>
      </div>
      <svg
        viewBox="0 0 600 175"
        role="img"
        aria-label="Closing stock over the sixteen days. The truck arrives on day eight."
      >
        {[15, 60, 105, 150].map((y) => (
          <path key={y} d={"M15 " + y + " H585"} stroke="#ffffff24" />
        ))}
        <path
          d="M281 5 V151"
          stroke="#ffb75d"
          strokeDasharray="5 4"
          strokeWidth="2"
        />
        <polyline
          points={result.days
            .map((d, i) => [15 + i * 38, 150 - (135 * d.stock) / max].join(","))
            .join(" ")}
          fill="none"
          stroke="#88efbf"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        {result.days.map((d, i) => (
          <g key={i}>
            <circle
              cx={15 + i * 38}
              cy={150 - (135 * d.stock) / max}
              r={day === i + 1 ? 8 : 4}
              fill={day === i + 1 ? "#ffaf50" : "#9cedc6"}
            />
            <text
              x={15 + i * 38}
              y="173"
              textAnchor="middle"
              fontSize="14"
              fill="#ddedea"
            >
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
      <input
        type="range"
        min={1}
        max={16}
        aria-label="Practice day"
        value={day}
        onChange={(e) => pick(+e.target.value)}
      />
      <div className="fw-read" aria-live="polite">
        <b>Day {day}</b>
        <span>{fmt(today.sold)} sold</span>
        <strong>{fmt(today.stock)} left</strong>
      </div>
    </div>
  );
}
function Help({ kind, data, result, day, pick, close, guide, subtitle }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="fw-dialog"
      aria-label="Guide"
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <div className="fw-split">
          <small>Guide</small>
          {guide}
          <button aria-label="Close guide" onClick={close}>
            <X />
          </button>
        </div>
        {subtitle}
        <h2>
          {kind === 19
            ? "How to read the bars"
            : kind === 20
              ? "What am I ordering?"
              : "Where did the stock go?"}
        </h2>
        {kind === 19 ? (
          <Bars data={data} expanded />
        ) : kind === 20 ? (
          <>
            <p>
              You already have {fmt(data.plan.on_hand)} units. The truck adds to
              what’s left after the first seven days of sales.
            </p>
            <div className="fw-explain">
              {["Smaller · 70%", "Suggested · 100%", "Larger · 130%"].map(
                (n, i) => (
                  <div key={n}>
                    <strong>{n}</strong>
                    <p>
                      {
                        [
                          "Less to store, but a higher chance of empty shelves.",
                          "Includes a safety buffer for the 14-day plan.",
                          "Covers more sales, but you may have dairy left over.",
                        ][i]
                      }
                    </p>
                  </div>
                ),
              )}
            </div>
          </>
        ) : (
          <>
            <Stock result={result} day={day} pick={pick} />
            <p>
              The line goes down as people buy dairy. It rises when the truck
              arrives. At zero, you cannot serve another customer until stock
              arrives.
            </p>
          </>
        )}
        <button className="primary fw-focus" onClick={close}>
          Got it <Check />
        </button>
      </section>
    </dialog>
  );
}
export default function Tutorial({
  go,
  save,
  look,
  quality,
  reduced,
  finish,
  musicOn,
  muteMusic,
}) {
  const [flat, setFlat] = useState(quality === "Dashboard"),
    [step, set] = useState(-1),
    [inside, enter] = useState(false),
    [walk, auto] = useState(false),
    [ready, loaded] = useState<boolean | null>(null);
  const [data, D] = useState<any>(),
    [choice, C] = useState(100),
    [picked, choose] = useState(false),
    [result, R] = useState<any>(),
    [previous, remember] = useState<any>(),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [day, Y] = useState(7),
    [trial, T] = useState(0),
    [help, H] = useState(0),
    [retry, again] = useState(false);
  const [voiced, V] = useState(localStorage.tutorialVoice !== "off"),
    [repeat, replay] = useState(0),
    [status, S] = useState(""),
    [captions, cc] = useState(false);
  const heading = useRef<HTMLDivElement>(null);
  const passed = result?.fill >= 95,
    floor = step === 0 || step === 1;
  const [ending, lastLine] = useState(0);
  const [seen, seenDay] = useState(false);
  const cue =
    help ||
    (step < 0
      ? 16
      : floor
        ? ready
          ? step === 0
            ? inside
              ? 8
              : 7
            : 9
          : 0
        : !data
          ? 0
          : step === 2
            ? 10
            : step === 3
              ? picked
                ? 12
                : retry
                  ? 22
                  : 11
              : step === 4
                ? seen
                  ? 23
                  : 13
                : passed
                  ? 18
                  : choice === 70
                    ? 24
                    : 17);
  function toggle() {
    if (voiced) {
      stopNarration();
      if (musicOn) muteMusic();
    } else unlockVoice().catch(() => S("failed"));
    localStorage.tutorialVoice = voiced ? "off" : "on";
    V(!voiced);
  }
  function sayAgain() {
    if (!voiced) toggle();
    else unlockVoice().catch(() => S("failed"));
    replay((n) => n + 1);
  }
  useEffect(() => {
    S("");
    lastLine(0);
    if (!voiced || !cue) return;
    let live = true;
    const start = () => {
      if (!live || document.hidden) return;
      lastLine(0);
      S("speaking");
      const done = (ok: boolean) => {
        if (live) S(ok ? "done" : "failed");
      };
      narrate(cue, 0, (ok) => {
        if (!live) return;
        if (ok && cue === 18) {
          const final = flat ? 15 : 14;
          lastLine(final);
          narrate(final, 0, done);
        } else done(ok);
      });
    };
    const timer = setTimeout(start, 160);
    const visibility = () => {
      if (document.hidden) stopNarration();
      else start();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      live = false;
      clearTimeout(timer);
      stopNarration();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [cue, voiced, repeat]);
  useEffect(() => {
    let live = true;
    E("");
    api("forecast", {...scenario,archive:true})
      .then((v) => {
        if (live) D(v);
      })
      .catch((e) => {
        if (live) E(e.message);
      });
    return () => {
      live = false;
    };
  }, [trial]);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => {
    if (help || step < 0) return;
    const timer = setTimeout(() => {
      const target = heading.current?.querySelector(".fw-focus:not(:disabled)");
      if (target && target.getBoundingClientRect().bottom > innerHeight - 10)
        target.scrollIntoView({
          block: "nearest",
          behavior:
            reduced || matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
        });
    }, 410);
    return () => clearTimeout(timer);
  }, [cue, step, reduced, help]);
  function change(n) {
    if (busy) return;
    if (n === 0) {
      enter(false);
      auto(false);
    }
    if (n === 2) loaded(null);
    if (n === 3) choose(false);
    set(n);
  }
  function skip() {
    setFlat(true);
    change(2);
  }
  function pickDay(n) {
    Y(n);
    if (n === 8) seenDay(true);
  }
  async function act() {
    if (busy) return;
    B(true);
    try {
      const p = await save({
        action: step === 2 ? "inspect" : "play",
        scenario:{...scenario,archive:true},
        terms: { ...terms, order: choice },
      });
      if (!p) return;
      if (step === 3) {
        remember(result);
        R(p.result);
        Y(7);
        seenDay(false);
      }
      if (step === 2) choose(false);
      set(step + 1);
    } finally {
      B(false);
    }
  }
  function back() {
    change(step === 2 && flat ? -1 : step - 1);
  }
  const tutorialTitle = [
    "Walk into the store",
    "Use the terminal",
    "Read the forecast",
    "Place an order",
    "Check your delivery",
    passed ? "Target reached" : "You ran short",
  ][step];
  const guide = (
    <div className="fw-voice">
      <button
        onClick={toggle}
        aria-label={voiced ? "Mute tutorial" : "Enable tutorial narration"}
        title={voiced ? "Mute tutorial" : "Enable tutorial narration"}
      >
        {voiced ? <Volume2 /> : <VolumeX />}
        <span>{voiced ? "Voice on" : "Voice off"}</span>
      </button>
      <button
        disabled={!cue}
        onClick={sayAgain}
        aria-label="Replay guidance"
        title="Replay guidance"
      >
        <RotateCcw />
        <span>Replay</span>
      </button>
      <button
        onClick={() => cc(!captions)}
        aria-label="Show captions"
        aria-pressed={captions}
        title="Captions"
      >
        CC
      </button>
    </div>
  );
  const subtitle =
    (captions || status === "failed") && cue !== 0 ? (
      <div className="fw-caption">
        {captions
          ? captionsText(ending || cue)
          : "Audio unavailable. Use the written instructions or press Replay."}
      </div>
    ) : null;
  function captionsText(n) {
    return scripts[n];
  }
  const title = (
    <>
      <small>
        {step === 5
          ? "Shift report"
          : "Objective " + String(step + 1).padStart(2, "0")}
      </small>
      <h2>{tutorialTitle}</h2>
    </>
  );
  const backBtn = (
    <button className="fw-back" onClick={back} disabled={busy}>
      <ArrowLeft />
      Back
    </button>
  );
  const startInside = () => {
    if (ready) auto(true);
  };
  const next = (label, handler, focus = true, disabled = false) => (
    <button
      disabled={busy || disabled}
      className={
        "fw-action " +
        (focus ? "primary fw-focus" : disabled ? "primary" : "fw-back")
      }
      onClick={handler}
    >
      {label}
      <ArrowRight />
    </button>
  );
  const more = (label, k) => (
    <button className="fw-more" onClick={() => H(k)}>
      <Maximize2 />
      {label}
    </button>
  );
  const total = data?.series.Selected.reduce((a, b) => a + b, 0);
  const plan = data?.plan;
  const extra = result?.days[7];
  return (
    <div className={"training " + (reduced ? "still" : "")}>
      <div className="fw-top">
        <button
          className="fw-home"
          onClick={() => go("Home")}
          aria-label="Exit tutorial"
        >
          <X />
          <span>Exit tutorial</span>
        </button>
        <b>First shift</b>
        {guide}
      </div>
      {step >= 0 && (
        <div className="fw-progress" aria-label="Tutorial progress">
          {steps.map((label, i) => (
            <span
              key={label}
              className={i === step ? "current" : i < step ? "past" : ""}
              aria-current={i === step ? "step" : undefined}
            >
              <i>{i < step ? <Check /> : i + 1}</i>
              {label}
            </span>
          ))}
        </div>
      )}
      {!help && subtitle}
      <div
        ref={heading}
        tabIndex={-1}
        className="fw-content"
        aria-label={tutorialTitle || "Mission briefing"}
      >
        {step === -1 ? (
          <section className="briefing">
            <div className="fw-poster">
              <Artwork name="Tutorial" />
              <div>
                <MapPin /> Quito, Ecuador · Store 01
              </div>
            </div>
            <div className="briefText">
              <small>Mission 01　 /　 Dairy</small>
              <h1>
                Keep the shelves <em>stocked.</em>
              </h1>
              <p>
                You manage the dairy aisle. Choose how much to order on one
                truck for the next <b>16 days</b>.
              </p>
              <div className="fw-goal">
                <Target />
                <div>
                  <strong>Serve at least 95% of demand</strong>
                  <p>
                    If shoppers want 100 items, sell them at least 95. You can
                    try again as often as you like.
                  </p>
                </div>
              </div>
              <p className="fw-note">
                <MousePointerClick />
                Follow the gold highlights. Every step works with a click or
                tap.
              </p>
              {next("Start shift", () => change(flat ? 2 : 0))}
              {!flat && (
                <button className="fw-back" onClick={skip}>
                  Skip walking · Use 2D tutorial
                </button>
              )}
            </div>
          </section>
        ) : floor ? (
          <div className="fw-floor">
            <div className="fw-viewport">
              <Suspense
                fallback={<div className="center">Preparing the market…</div>}
              >
                <Floor
                  quality={quality}
                  mode="play"
                  look={look}
                  lesson={step}
                  autoWalk={walk}
                  reduced={reduced}
                  onReady={loaded}
                  onEnter={() => {
                    auto(false);
                    enter(true);
                  }}
                  onGo={() => (ready === false ? skip() : change(2))}
                />
              </Suspense>
              {ready && (
                <button
                  className={"waypoint " + (step ? "counter" : "")}
                  disabled={walk}
                  onClick={
                    step
                      ? () => change(2)
                      : inside
                        ? () => change(1)
                        : startInside
                  }
                >
                  <span>
                    {step
                      ? "Open terminal"
                      : inside
                        ? "Find the terminal"
                        : walk
                          ? "Walking…"
                          : "Store entrance"}
                  </span>
                  <ChevronDown />
                </button>
              )}
            </div>
            <aside className="fw-coach" key={step}>
              {title}
              {step === 0 ? (
                <>
                  {inside ? (
                    <p>
                      <Check /> You’re inside. Head to the checkout to see how
                      much dairy the store may sell.
                    </p>
                  ) : (
                    <p>
                      Walk straight through the doors. Hold <kbd>↑</kbd> or{" "}
                      <kbd>W</kbd>, or use the gold button to walk
                      automatically.
                    </p>
                  )}
                  {next(
                    inside
                      ? "Find the terminal"
                      : walk
                        ? "Walking…"
                        : "Take me inside",
                    inside ? () => change(1) : startInside,
                    true,
                    walk || !ready,
                  )}
                </>
              ) : (
                <>
                  <p>
                    The checkout screen shows the sales forecast. Click Open
                    terminal or press <kbd>E</kbd>.
                  </p>
                  {next("Open terminal", () => change(2))}
                  {backBtn}
                </>
              )}
              <button className="fw-back" onClick={skip}>
                Skip walking · Use 2D tutorial
              </button>
            </aside>
          </div>
        ) : err ? (
          <button onClick={() => T(trial + 1)}>Retry forecast</button>
        ) : !data ? (
          <p>Loading your forecast…</p>
        ) : (
          <section key={step} className="fw-desk">
            <div className="fw-split">
              <div>{title}</div>
              <Artwork
                name={
                  ["", "", "Forecast lab", "Inventory", "Monitor", "Impact"][
                    step
                  ]
                }
              />
              <div className="fw-tag">
                Dairy · Store 1<br />
                16–31 Aug 2017
              </div>
            </div>
            {step === 2 && (
              <>
                <p>
                  How much dairy will customers buy? The green bars estimate
                  daily sales. Gold shows what you’d expect if last week
                  repeated.
                </p>
                <div className="fw-glass">
                  <div className="fw-split">
                    <strong>{fmt(total)} units forecast over 16 days</strong>
                    {more("Enlarge chart", 19)}
                  </div>
                  <Bars data={data} />
                </div>
                <div className="fw-tip">
                  <Lightbulb />
                  You already have {fmt(plan.on_hand)} units. You’ll need a
                  delivery to keep selling. Choose Plan my order.
                </div>
                <div className="fw-actions">
                  {backBtn}
                  {next("Plan my order", act)}
                </div>
              </>
            )}
            {step === 3 && (
              <>
                <div className="fw-split">
                  <p>
                    Stock on hand <b>{fmt(plan.on_hand)}</b>　·　Truck arrives
                    on <b>day 8</b>.
                  </p>
                  {more("Explain orders", 20)}
                </div>
                <p className="fw-tip">
                  <MousePointerClick />
                  {picked
                    ? "Order selected. Run the shift to see how long your stock lasts."
                    : retry
                      ? "Select Larger to keep selling through day 16."
                      : "Choose Suggested first. It plans for 14 days with a little extra in case sales are higher."}
                </p>
                <div className="fw-picks">
                  {[70, 100, 130].map((n, i) => (
                    <button
                      key={n}
                      className={
                        !picked && n === (retry ? 130 : 100) ? "fw-focus" : ""
                      }
                      aria-pressed={picked && n === choice}
                      disabled={busy}
                      onClick={() => {
                        C(n);
                        choose(true);
                      }}
                    >
                      <span>{["Smaller", "Suggested", "Larger"][i]}</span>
                      <strong>{fmt((n * plan.suggested_units) / 100)}</strong>
                      units
                      <i>
                        {picked && choice === n ? (
                          <>
                            <Check /> Selected
                          </>
                        ) : !picked && n === (retry ? 130 : 100) ? (
                          "Try this"
                        ) : (
                          n + "%"
                        )}
                      </i>
                    </button>
                  ))}
                </div>
                <p aria-live="polite">
                  {!picked
                    ? "A larger order may prevent shortages but leave more unsold dairy."
                    : choice === 70
                      ? "Less to store, but a higher chance of empty shelves."
                      : choice === 130
                        ? "Extra stock can help cover days 15 and 16."
                        : "Let’s see if the buffer lasts until day 16."}
                </p>
                <div className="fw-actions">
                  {backBtn}
                  {next(
                    busy ? "Simulating…" : "Run 16 days",
                    act,
                    picked,
                    !picked,
                  )}
                </div>
                <p className="fw-fine">
                  Simulated sales follow the forecast. Practice orders earn
                  badges and appear in your shift history.
                </p>
              </>
            )}
            {step === 4 && (
              <>
                <div className="fw-split">
                  <p>The truck arrives after seven days of sales.</p>
                  {more("Enlarge stock chart", 21)}
                </div>
                <div className="fw-glass">
                  <Stock result={result} day={day} pick={pickDay} />
                  <div className="fw-days">
                    {[7, 8].map((n) => (
                      <button
                        key={n}
                        aria-pressed={day === n}
                        className={!seen && n === 8 ? "fw-focus" : ""}
                        onClick={() => pickDay(n)}
                      >
                        Day {n}
                        {n === 8 ? <Truck /> : null}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="fw-tip">
                  <Truck />
                  {!seen
                    ? day === 7
                      ? "Choose Day 8 to see the delivery."
                      : "You’re on day " +
                        day +
                        ". Choose Day 8 to find the truck."
                    : "On day 8, the truck added " +
                      fmt(extra.received) +
                      " units. After sales, " +
                      fmt(extra.stock) +
                      " were left. Choose See results."}
                </p>
                <div className="fw-actions">
                  {backBtn}
                  {next("See results", () => change(5), seen, !seen)}
                </div>
              </>
            )}
            {step === 5 && (
              <>
                <div className={"fw-score " + (passed ? "won" : "")}>
                  {passed ? <Trophy /> : <Target />}
                  <div>
                    <strong>{result.fill.toFixed(1)}%</strong>
                    <p>of demand served · Goal 95%</p>
                  </div>
                </div>
                <div className="fw-metrics">
                  <div>
                    <b>{fmt(result.order)}</b>Ordered
                  </div>
                  <div>
                    <b>{fmt(result.lost)}</b>Units missed
                  </div>
                  <div>
                    <b>{fmt(result.stock)}</b>Left over
                  </div>
                </div>
                <p>
                  Before delivery · {fmt(result.days[6].stock)} left on day 7.
                  After delivery and sales · {fmt(extra.stock)} left on day 8.
                </p>
                {previous && (
                  <p>
                    Previous attempt · {previous.fill.toFixed(1)}% served with{" "}
                    {fmt(previous.stock)} units left.
                  </p>
                )}
                <div className="fw-tip">
                  <Lightbulb />
                  {passed
                    ? "You met the target. Extra stock helped, but leftover dairy can spoil. Compare a smaller order or explore your store."
                    : choice === 70
                      ? "The smaller delivery ran out before the end of your shift. Try a larger order and compare how many units you miss."
                      : "The suggested order covers 14 days. The shift lasts 16. Try a larger delivery to cover the last two days."}
                </div>
                <div className="fw-actions">
                  <button
                    className={passed ? "fw-back" : "primary fw-focus"}
                    onClick={() => {
                      again(!passed);
                      change(3);
                    }}
                  >
                    <RotateCcw />
                    {passed ? "Try another order" : "Try a larger order"}
                  </button>
                  {next(
                    flat ? "Open inventory" : "Visit my shelf",
                    () => finish(result, choice, flat),
                    passed,
                  )}
                </div>
                <button className="fw-back" onClick={() => change(4)}>
                  <ArrowLeft />
                  Review delivery
                </button>
              </>
            )}
          </section>
        )}
      </div>
      {help > 0 && (
        <Help
          guide={guide}
          subtitle={subtitle}
          kind={help}
          data={data}
          result={result}
          day={day}
          pick={pickDay}
          close={() => H(0)}
        />
      )}
    </div>
  );
}
