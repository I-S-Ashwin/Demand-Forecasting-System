import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ArrowRight, ChevronDown, MapPin, Play } from "lucide-react";
import Discover from "./Discover";

export default function Home({ go, reduced }) {
  const bg = useRef(null),
    title = useRef(null);
  useEffect(() => {
    const nodes = [bg.current, title.current];
    if (reduced) return;
    function scroll() {
      const y = Math.min(window.innerHeight, window.scrollY);
      gsap.to(nodes[0], {
        y: y * 0.37,
        scale: 1.015 + y * 0.00027,
        duration: 0.35,
        overwrite: "auto",
      });
      gsap.to(nodes[1], {
        y: y * 0.14,
        opacity: Math.max(0, 1 - y / 650),
        duration: 0.25,
        overwrite: "auto",
      });
    }
    function move(e) {
      gsap.to(nodes[0], {
        x: 12 * (0.5 - e.clientX / window.innerWidth),
        duration: 1,
        overwrite: "auto",
      });
    }
    scroll();
    window.addEventListener("scroll", scroll);
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pointermove", move);
      gsap.killTweensOf(nodes);
      gsap.set(nodes, { clearProps: "all" });
    };
  }, [reduced]);
  return (
    <>
      <main className="hero">
        <div ref={bg} className="backdrop" />
        <div className="shade" />
        <article ref={title}>
          <small>
            <i /> INTELLIGENT DEMAND FORECASTING
          </small>
          <h1>
            Favorita
            <br />
            <em>World</em>
          </h1>
          <p>
            See what 54 stores in Ecuador will sell over the next 30 or 60 days, how accurate the forecast is, and how much to order.
          </p>
          <div className="row">
            <button className="primary" onClick={() => go("Dashboard")}>
              Open dashboard <ArrowRight />
            </button>
            <button className="direct" onClick={() => go("Tutorial")}>
              Start tutorial <ArrowRight />
            </button>
            <button className="direct" onClick={() => go("Character")}>
              Enter world <ArrowRight />
            </button>
            <button className="watch" onClick={() => go("movie")}>
              <span>
                <Play size={16} fill="currentColor" />
              </span>
              Watch intro
            </button>
          </div>
        </article>
        <div className="herofoot">
          <button
            onClick={() =>
              document
                .getElementById("explore")
                ?.scrollIntoView({ behavior: reduced ? "instant" : "smooth" })
            }
          >
            <ChevronDown /> Scroll to explore
          </button>
          <span>
            <MapPin size={17} /> Quito, Ecuador
          </span>
        </div>
      </main>
      <Discover go={go} />
    </>
  );
}
