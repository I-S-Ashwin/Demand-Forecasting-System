import Artwork from "./Artwork"
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesCombined,
  Store,
  Boxes,
  BookOpen,
} from "lucide-react";
export default function Discover({ go }) {
  const [order, change] = useState(30);
  const balance = order - 60;
  return (
    <section id="explore">
      <div className="overview">
        {[
          ["54", "stores"],
          ["33", "product families"],
          ["16", "days to forecast"],
          ["10", "achievements"],
        ].map(([n, k]) => (
          <div key={k}>
            <b>{n}</b>
            <span>{k}</span>
          </div>
        ))}
      </div>
      <div className="introSplit">
        <div className="manager">
          <img
            src="/manager.png"
            alt="Market manager checking an order beside the produce aisle"
            loading="lazy"
          />
          <span>Quito · Morning shift</span>
        </div>
        <div>
          <small>01　/　THE DECISION</small>
          <h2>Can you keep the shelves stocked?</h2>
          <p>
            Try a one-day example. You have 40 cartons of milk and expect to
            sell 100. How many more would you order?
          </p>
          <div className="challenge">
            <label>
              Order quantity <b>{order} cartons</b>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={order}
                onChange={(e) => change(+e.target.value)}
              />
            </label>
            <p aria-live="polite">
              {balance < 0
                ? Math.abs(balance) +
                  " customers could miss out if each buys one carton."
                : balance > 0
                  ? balance + " cartons left. How long will they stay fresh?"
                  : "Exactly enough for the expected sales. What if more customers arrive?"}
            </p>
          </div>
          <button className="primary" onClick={() => go("Tutorial")}>
            Start tutorial <ArrowRight />
          </button>
        </div>
      </div>
      <small>02　/　CHOOSE YOUR PATH</small>
      <h2>Where will you start?</h2>
      <div className="cards">
        {[
          [
            Store,
            "Store floor",
            "Choose your character, walk the aisles and visit the warehouse.",
            "Character",
          ],
          [
            ChartNoAxesCombined,
            "Store dashboard",
            "Check demand, stock and delivery dates before planning an order.",
            "Dashboard",
          ],
          [
            Boxes,
            "Inventory",
            "Place a simulated order and test a late delivery or promotion.",
            "Inventory",
          ],
        ].map(([Icon, title, desc, to]: any) => (
          <button key={title} onClick={() => go(to)}>
            <Artwork name={title==="Store floor"?"Character":to==="Dashboard"?"Forecast lab":to}/><Icon />
            <h3>
              {title} <ArrowUpRight />
            </h3>
            <p>{desc}</p>
          </button>
        ))}
      </div>
      <div className="help">
        <div>
          <small>03　/　FIELD GUIDE</small>
          <h2>Playing for the first time?</h2>
          <button onClick={() => go("Tutorial")}>
            <BookOpen /> Walk me through it
          </button>
        </div>
        <div>
          {[
            [
              "How do I move around?",
              "Use WASD or the arrows. Hold Shift to run, drag to look around and press V to switch cameras. On a phone, use the on-screen arrows.",
            ],
            [
              "How do I open a tool?",
              "Press E or tap the action at the bottom. Use the location shortcuts to jump to the terminal, office or warehouse.",
            ],
            [
              "Can I play without 3D?",
              "Yes. Choose Dashboard or Inventory. Both use the same forecasts. The tutorial also has a 2D option.",
            ],
            [
              "What is real and what is simulated?",
              "The historical sales come from Ecuadorian stores. Replay compares forecasts with known sales. Forecast uses modeled demand. Inventory accepts manual stock entries. Practice orders and events never change the register.",
            ],
            [
              "How do I save my progress?",
              "Guest progress stays in this browser session. Open Guest and register to keep your character, badges and recent orders in a local account.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
      <footer>
        Independent academic simulation · Historical Ecuador sales, 2013–2017 ·
        No affiliation with Corporación Favorita
      </footer>
    </section>
  );
}
