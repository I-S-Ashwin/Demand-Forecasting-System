import "./interface.css";
import Artwork from "./Artwork";
import Tutorial from "./Tutorial";
import Home from "./Home";
import { useEffect, useState, useRef, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  Volume2,
  VolumeX,
  UserRound,

  ArrowRight,
  ArrowUpRight,
  ChevronDown,

  Settings2,
  X,
  ChartNoAxesCombined,
  Boxes,
  Trophy,
  Check,
  Globe2,
  Store,
  BookOpen,
  Lock,
  Menu,
  MoveLeft,
  MonitorPlay,
} from "lucide-react";

import { sound, tone, unlockVoice } from "./audio";
import "@fontsource-variable/manrope";
import "@fontsource-variable/space-grotesk";
import "./style.css";
import "./market.css";
import ManagerNav from "./manager/ManagerNav";
import {currentView, rememberView} from "./manager/workspace";
const Scene = lazy(() => import("./Scene"));
const Lab = lazy(() => import("./Lab"));
const presets = [
  { person: 0, shirt: 0, skin: 1, style: "Bun", glasses: false },
  { person: 1, shirt: 1, skin: 2, style: "Cap", glasses: false },
  { person: 2, shirt: 2, skin: 0, style: "Bun", glasses: true },
  { person: 3, shirt: 3, skin: 3, style: "Crop", glasses: false },
];
const roles = [
  "Trainee",
  "Store assistant",
  "Demand analyst",
  "Store manager",
  "Supply chain manager",
  "Regional director",
  "Executive",
];
const badges = {
  "First Forecast": "Inspect a live forecast.",
  "Forecast Explorer": "Compare five or more methods.",
  "Pattern Detective": "Inspect all six demand patterns.",
  "Data Scientist": "Test a change to recent sales.",
  "Inventory Strategist": "Run a stock simulation.",
  "Baseline Breaker":
    "Replay a series with over 10% lower log error than last week.",
  "Supply Chain Hero": "Serve at least 95% of demand.",
  "Waste Reducer":
    "With spoilage enabled, waste under 2% of ordered units and serve over 90%.",
  "Regional Manager": "Run orders in three stores.",
  "Forecast Master": "Collect the other nine badges.",
};
export const scenario = {
  store: 1,
  family: "DAIRY",
  mode: "Sandbox",
  change: 0,
  lead: 7,
  review: 7,
  cover: 7,
  percentile: 0.9,
  method: "Selected",
};
export const terms = {
  price: 3,
  cost: 2,
  holding: 0.02,
  penalty: 0.5,
  spoilage: 0,
  order: 100,
  event: "Normal",
};
export async function api(path, body?) {
  const csrf =
    document.cookie
      .split("; ")
      .find((x) => x.startsWith("csrftoken="))
      ?.split("=")[1] || "";
  const res = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-CSRFToken": csrf },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!res.ok) {
    const info = await res.json().catch(() => ({}));
    throw Error(
      typeof info.detail === "string"
        ? info.detail
        : "Please check your inputs or refresh the page.",
    );
  }
  return res.json();
}
function Brand() {
  return (
    <>
      <span className="fruit" />
      <b>
        favorita<span> world</span>
      </b>
    </>
  );
}
function App() {
  const [page, setPage] = useState(currentView),
    [modal, show] = useState(""),
    [profile, setProfile] = useState<any>({
      name: "Guest",
      badges: [],
      history: [],
      patterns: [],
    }),
    [ready, setReady] = useState(false);
  const [audio, setAudio] = useState(false),
    [quality, qualitySet] = useState(localStorage.quality || "High"),
    [reduced, motion] = useState(
      localStorage.motion
        ? localStorage.motion === "off"
        : matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  const [look, wear] = useState(presets[0]),
    [error, fail] = useState(""),
    [notice, notify] = useState(""),
    [menu, toggle] = useState(false);
  const [q, Q] = useState<any>(scenario),
    [t, T] = useState(terms),
    [guide, G] = useState(-1),
    [active, A] = useState(false),
    [busy, B] = useState(false);
  const [result, R] = useState<any>(null);
  const level = Math.min(6, profile.badges.length);
  const world = page === "play",
    home = page === "Home",
    movie = page === "movie",
    lab = !world && !home && !movie && page !== "Tutorial";
  const timer = useRef<number>(0);
  function toast(s) {
    notify(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => notify(""), 4000);
  }
  async function save(body?) {
    B(true);
    fail("");
    try {
      const p = await api("profile", body);
      setProfile(p);
      setReady(true);
      if (!body || ["login", "register", "logout"].includes(body.action)) {
        wear(p.avatar?.style ? p.avatar : presets[0]);
        R(null);
      } else if (
        page !== "Tutorial" &&
        p.badges.length > profile.badges.length
      ) {
        toast(
          "Unlocked · " +
            p.badges.filter((b) => !profile.badges.includes(b)).join(" + "),
        );
        tone(780, 0.5);
      }
      return p;
    } catch (e) {
      fail(e.message);
      return null;
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    save();
  }, []);
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") {
        show("");
        toggle(false);
        if (movie) go("play");
      }
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [movie]);
  useEffect(() => {
    function restore() {
      toggle(false);
      show("");
      G(-1);
      setPage(currentView());
      window.scrollTo(0, 0);
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function go(to) {
    fail("");
    toggle(false);
    show("");
    tone(448, 0.09, 0.014);
    if (
      ["Profile", "Settings", "Achievements", "Character", "Missions"].includes(
        to,
      )
    ) {
      show(to);
      return;
    }
    if (to === "Guide") {
      G(0);
      to = "Impact";
    } else if (to === "Home" || to === "play" || to === "movie") G(-1);
    if (to === "play") {
      A(quality !== "Dashboard");
      if (quality === "Dashboard") to = "Dashboard";
    }
    if (to === "Home") A(false);
    if (to === "Tutorial") {
      notify("");
      if (localStorage.tutorialVoice !== "off") unlockVoice().catch(() => {});
    }
    if (to === "Tutorial") G(-1);
    if (to === "Dashboard") G(-1);
    rememberView(to, page);
    setPage(to);
    window.scrollTo(0, 0);
  }
  const current = Object.keys(badges).find((k) => !profile.badges.includes(k));
  const npc = world
    ? ["Sofía", "Elena", "Mateo", "Diego", "Camila"][level % 5]
    : "";
  return (
    <>
      {!movie && page !== "Tutorial" && (
        <header className={home ? "transparent" : lab ? "workspaceHeader" : ""}>
          <button className="brand" aria-label="Favorita World home" onClick={() => go("Home")}>
            <Brand />
          </button>
          {lab ? <ManagerNav page={page} active={active} go={to=>{G(-1);go(to)}}/> :
          <nav className={menu ? "open" : ""}>
            {[
              ["Home", "Home"],
              ["Tutorial", "Tutorial"],
              [active ? "Resume" : "World", active ? "play" : "Character"],
              ["Dashboard", "Dashboard"],
              ["Forecast lab", "Forecast lab"],
              ["Achievements", "Achievements"],
            ].map(([label, to]) => (
              <button
                className={
                  page === to
                    ? "selected"
                    : ""
                }
                key={label}
                onClick={() => go(to)}
              >
                {label}
              </button>
            ))}
            <button onClick={() => window.open("/docs", "_blank", "noopener")}>
              APIs
            </button>
          </nav>}
          <div className="tools">
            <button
              title={audio ? "Mute" : "Enable sound"}
              onClick={() => {
                localStorage.tutorialVoice = audio ? "off" : "on";
                sound(!audio);
                setAudio(!audio);
              }}
            >
              {audio ? <Volume2 /> : <VolumeX />}
            </button>
            <button title="Settings" onClick={() => go("Settings")}>
              <Settings2 />
            </button>
            <button className="profile" aria-label={profile.name} onClick={() => go("Profile")}>
              <UserRound />
              {profile.name}
              <ChevronDown size={15} />
            </button>
            {!lab && <button className="hamb" aria-expanded={menu} title="Menu" onClick={() => toggle(!menu)}>
              <Menu />
            </button>}
          </div>
        </header>
      )}
      {page === "Tutorial" ? (
        <Tutorial
          go={go}
          quality={quality}
          musicOn={audio}
          muteMusic={() => {
            sound(false);
            setAudio(false);
          }}
          reduced={reduced}
          look={profile.avatar?.style ? profile.avatar : presets[0]}
          save={save}
          finish={(result, choice, flat) => {
            Q(scenario);
            T({ ...terms, order: choice });
            R(result);
            go(flat || quality === "Dashboard" ? "Inventory" : "play");
          }}
        />
      ) : home ? (
        <Home go={go} reduced={reduced} />
      ) : (
        <Suspense fallback={<div className="center">Opening…</div>}>
          {lab ? (
            <Lab
              {...{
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
              }}
            />
          ) : (
            <>
              <Scene
                mode={page}
                reduced={reduced}
                look={profile.avatar?.style ? profile.avatar : presets[0]}
                quality={quality}
                audio={audio}
                toggleAudio={() => {
                  localStorage.tutorialVoice = audio ? "off" : "on";
                  sound(!audio);
                  setAudio(!audio);
                }}
                onGo={go}
                ledger={world ? result : null}
                family={q.family}
                store={q.store}
              />
              {world && (
                <button className="mission" onClick={() => go("Missions")}>
                  <small>
                    {npc} · {roles[level]}
                  </small>
                  <strong>{current || "Campaign complete"}</strong>
                  {current ? badges[current] : "Continue in sandbox."}
                  <span>View missions ↗</span>
                </button>
              )}
            </>
          )}
        </Suspense>
      )}
      {modal && (
        <div
          className="veil"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) show("");
          }}
        >
          <div
            role="dialog"
            aria-label={modal}
            className={"panel " + (modal === "Character" ? "large" : "")}
          >
            <button
              className="close"
              title="Close"
              onClick={() => {
                show("");
                fail("");
              }}
            >
              <X />
            </button>
            <div className="panelTitle">
              <Artwork name={modal} />{" "}
              <small>FAVORITA WORLD　/　{roles[level]}</small>
              <h2>{modal === "Character" ? "Choose your character" : modal}</h2>
            </div>{" "}
            {modal === "Character" && (
              <div className="choose">
                <Suspense fallback={<p>Loading crew…</p>}>
                  <Scene mode="preview" look={look} onGo={go} />
                </Suspense>
                <div>
                  <div className="row chips">
                    {["Sofía", "Mateo", "Elena", "Diego"].map((n, i) => (
                      <button
                        className={look.person === i ? "on" : ""}
                        key={i}
                        onClick={() => wear(presets[i])}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  {["skin", "shirt"].map((k, i) => (
                    <div className="option" key={k}>
                      {i ? "Uniform" : "Skin tone"}
                      <div className="row">
                        {(i
                          ? [
                              "#107862",
                              "#c04c23",
                              "#304a77",
                              "#863e68",
                              "#d8a636",
                            ]
                          : ["#f0b58c", "#bd7955", "#8b5032", "#613422"]
                        ).map((col, j) => (
                          <button
                            title={
                              j === 4
                                ? "Unlock with three badges"
                                : k + " " + (j + 1)
                            }
                            className="swatch"
                            style={{ background: col }}
                            key={col}
                            disabled={j === 4 && level < 3}
                            onClick={() => wear({ ...look, [k]: j })}
                          >
                            {j === 4 && level < 3 ? (
                              <Lock size={14} />
                            ) : look[k] === j ? (
                              <Check />
                            ) : null}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="row chips">
                    {["Crop", "Bun", "Cap", "Glasses"].map((n) => (
                      <button
                        key={n}
                        className={
                          (n === "Glasses" ? look.glasses : look.style === n)
                            ? "on"
                            : ""
                        }
                        onClick={() =>
                          wear(
                            n === "Glasses"
                              ? { ...look, glasses: !look.glasses }
                              : { ...look, style: n },
                          )
                        }
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <p>
                    Explore with WASD or the location shortcuts. Open the lab to
                    plan your first order.
                  </p>
                  {!ready && !busy && <button onClick={()=>save()}>Retry profile</button>}
                  <button
                    disabled={busy || !ready}
                    className="primary"
                    onClick={async () => {
                      if (await save({ action: "look", avatar: look }))
                        go("play");
                    }}
                  >
                    Start shift <ArrowRight />
                  </button>
                </div>
              </div>
            )}
            {modal === "Profile" && (
              <>
                <p>
                  {profile.name} · {profile.badges.length} of 10 achievements
                </p>
                <div className="row chips">
                  <button onClick={() => go("Character")}>
                    Change character
                  </button>
                  <button onClick={() => go("History")}>Shift history</button>
                </div>
                {!profile.authenticated ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      if (
                        await save({
                          action: (
                            e.nativeEvent as SubmitEvent
                          ).submitter?.getAttribute("value") || "login",
                          name: f.get("name"),
                          password: f.get("password"),
                        })
                      )
                        show("");
                    }}
                  >
                    <p>
                      Register to keep this guest’s badges and orders under your
                      own account.
                    </p>
                    <input
                      autoComplete="username"
                      name="name"
                      required
                      placeholder="Username"
                    />
                    <input
                      name="password"
                      autoComplete="current-password"
                      type="password"
                      required
                      minLength={8}
                      placeholder="Password · 8+ characters"
                    />
                    <div className="row">
                      <button disabled={busy} className="primary" value="login">
                        Sign in
                      </button>
                      <button disabled={busy} value="register">
                        Register
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    onClick={async () => {
                      if (await save({ action: "logout" })) go("Home");
                    }}
                  >
                    Sign out
                  </button>
                )}
              </>
            )}
            {modal === "Settings" && (
              <>
                <label>
                  Rendering quality
                  <select
                    value={quality}
                    onChange={(e) => {
                      qualitySet((localStorage.quality = e.target.value));
                      if (e.target.value === "Dashboard") go("Dashboard");
                    }}
                  >
                    {["Ultra", "High", "Medium", "Low", "Dashboard"].map(
                      (n) => (
                        <option key={n}>{n}</option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={reduced}
                    onChange={(e) => {
                      motion(e.target.checked);
                      localStorage.motion = e.target.checked ? "off" : "on";
                    }}
                  />{" "}
                  Reduce page motion
                </label>
                <p>
                  Sound includes music, interaction tones and a locally rendered
                  narrator. Dashboard mode opens analytics directly when
                  starting a shift.
                </p>
                <button className="primary" onClick={() => go("Guide")}>
                  <MonitorPlay /> Guided evaluation
                </button>
              </>
            )}
            {(modal === "Achievements" || modal === "Missions") && (
              <>
                <p>
                  {profile.badges.length} / 10 collected ·{" "}
                  {profile.patterns.length} / 6 patterns inspected
                </p>
                <progress value={profile.badges.length} max="10" />
                <div className="row chips">
                  <button onClick={() => go("Forecast lab")}>
                    Forecast lab
                  </button>
                  <button onClick={() => go("Inventory")}>Plan stock</button>
                  <button onClick={() => go("Character")}>Wardrobe</button>
                </div>
                {Object.entries(badges).map(([name, desc]) => (
                  <div className="badge" key={name}>
                    {profile.badges.includes(name) ? (
                      <Trophy color="#ffb65c" />
                    ) : (
                      <Lock />
                    )}
                    <div>
                      <b>{name}</b>
                      <p>{desc}</p>
                    </div>
                  </div>
                ))}
              </>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
      )}
      {(notice || (error && !modal)) && (
        <button
          className="toast"
          onClick={() => {
            notify("");
            fail("");
          }}
        >
          {error || notice} <X size={14} />
        </button>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
import "./coach.css";
