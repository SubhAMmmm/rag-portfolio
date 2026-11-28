import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { istParts } from "./sun.js";
import { reduceMotion } from "./ui.jsx";

const nowMin = () => { const p = istParts(); return p.h * 60 + p.m + p.s / 60; };
const Ctx = createContext(null);
export const useTime = () => useContext(Ctx);

/** Shared clock for the sky, the sundial and the time-travel control. */
export function TimeProvider({ children }) {
  const [live, setLive] = useState(true);
  const [minutes, setMinutes] = useState(nowMin());
  const [playing, setPlaying] = useState(false);
  const raf = useRef(0);
  useEffect(() => {
    if (!live) return;
    setMinutes(nowMin());
    const id = setInterval(() => setMinutes(nowMin()), 20000);
    return () => clearInterval(id);
  }, [live]);
  const stop = () => { cancelAnimationFrame(raf.current); setPlaying(false); };
  const travel = useCallback(m => { stop(); setLive(false); setMinutes(((m % 1440) + 1440) % 1440); }, []);
  const goLive = useCallback(() => { stop(); setLive(true); }, []);
  const playDay = useCallback(() => {
    stop(); setLive(false); setPlaying(true);
    const start = nowMin(), dur = reduceMotion ? 1 : 14000, t0 = performance.now();
    const step = t => {
      const p = Math.min(1, (t - t0) / dur);
      setMinutes((start + p * 1440) % 1440);
      if (p < 1) raf.current = requestAnimationFrame(step); else { setPlaying(false); setLive(true); }
    };
    raf.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return <Ctx.Provider value={{ minutes, live, playing, travel, goLive, playDay }}>{children}</Ctx.Provider>;
}
