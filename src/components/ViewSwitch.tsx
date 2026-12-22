"use client";

import { useEffect, useRef, useState } from "react";

type View = "map" | "years" | "fifty" | "essays";

export function ViewSwitch({ fifty = false }: { fifty?: boolean }) {
  const [at, setAt] = useState<View>("map");
  const [hasFifty, setHasFifty] = useState(fifty);
  const pinUntil = useRef(0);

  useEffect(() => {
    let tries = 0;
    const marker = 108;
    const sync = () => {
      if (Date.now() < pinUntil.current) return;
      const order: View[] = ["map", "years", "fifty", "essays"];
      let next: View = "map";
      for (const id of order) {
        const node = document.getElementById(id);
        if (!node) continue;
        if (node.getBoundingClientRect().top <= marker) next = id;
      }
      setAt(next);
    };
    const timer = window.setInterval(() => {
      const map = document.getElementById("map");
      const years = document.getElementById("years");
      const fifty = document.getElementById("fifty");
      const essays = document.getElementById("essays");
      tries += 1;
      if (!map || !years || !essays) {
        if (tries > 40) window.clearInterval(timer);
        return;
      }
      window.clearInterval(timer);
      setHasFifty(Boolean(fifty));
      sync();
      window.addEventListener("scroll", sync, { passive: true });
      window.addEventListener("resize", sync);
    }, 50);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  function jump(view: View) {
    setAt(view);
    pinUntil.current = Date.now() + 900;
  }

  return (
    <nav className="view-switch" aria-label="On this page">
      <a href="#map" className={at === "map" ? "on" : ""} onClick={() => jump("map")}>
        Map
      </a>
      <a href="#years" className={at === "years" ? "on" : ""} onClick={() => jump("years")}>
        Years
      </a>
      {hasFifty ? (
        <a href="#fifty" className={at === "fifty" ? "on" : ""} onClick={() => jump("fifty")}>
          50 years
        </a>
      ) : null}
      <a href="#essays" className={at === "essays" ? "on" : ""} onClick={() => jump("essays")}>
        Essays
      </a>
    </nav>
  );
}
