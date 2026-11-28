import React, { useMemo, useRef } from "react";
import { useTime } from "../lib/time.jsx";
import { solarElevation, sunTimes, fmtMin } from "../lib/sun.js";

/* A vertical day: midnight at the top, noon in the middle, midnight at the bottom.
   The sun (or moon) rides the rail; drag it, or use the arrow keys. */
const TICKS = [[0, "12 am"], [360, "6 am"], [720, "noon"], [1080, "6 pm"], [1440, "12 am"]];

export default function SkyRail() {
  const { minutes, live, playing, travel, goLive, playDay } = useTime();
  const sun = useMemo(() => sunTimes(), []);
  const e = solarElevation(minutes);
  const trackRef = useRef(null), dragging = useRef(false);
  const r = (sun.rise * 60 / 1440 * 100).toFixed(1), s = (sun.set * 60 / 1440 * 100).toFixed(1);
  const pct = minutes / 1440 * 100;
  const night = e < -4;

  const fromY = ev => { const b = trackRef.current.getBoundingClientRect(); travel(Math.max(0, Math.min(1439, (ev.clientY - b.top) / b.height * 1440))); };
  const onKey = ev => {
    const step = { ArrowUp: -15, ArrowDown: 15, PageUp: -60, PageDown: 60 }[ev.key];
    if (step) { ev.preventDefault(); travel(minutes + step); }
    if (ev.key === "Home") { ev.preventDefault(); travel(0); }
    if (ev.key === "End") { ev.preventDefault(); travel(1439); }
  };

  return (
    <aside className={"skyrail" + (night ? " night" : "")} data-component="SkyRail" aria-label="Live sky over Bhubaneswar">
      <span className={"sr-dot" + (live ? " on" : "")} title={live ? "Live sky over Bhubaneswar" : "Time travel"} aria-hidden="true" />
      <div className="sr-body">
        <div className="sr-ticks" aria-hidden="true">{TICKS.map(([m, l], i) => <span key={i} style={{ top: (m / 1440 * 100) + "%" }}>{l}</span>)}</div>
        <div className="sr-track" ref={trackRef} style={{ "--rise": r + "%", "--set": s + "%" }}
          onPointerDown={ev => { dragging.current = true; ev.currentTarget.setPointerCapture(ev.pointerId); fromY(ev); }}
          onPointerMove={ev => dragging.current && fromY(ev)}
          onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}>
          <span className="sr-fill" style={{ height: pct + "%" }} />
          <span className="sr-orb" role="slider" tabIndex={0} aria-label="Move the sky through the day" title="Drag to move the sky through the day"
            aria-valuemin={0} aria-valuemax={1439} aria-valuenow={Math.round(minutes)} aria-valuetext={fmtMin(minutes)} aria-orientation="vertical"
            onKeyDown={onKey} style={{ top: pct + "%" }} />
        </div>
      </div>
      <div className="sr-foot">
        <button type="button" className="sr-btn" onClick={playDay} disabled={playing} aria-label="Play 24 hours of sky" title="Play a day">▶</button>
        {!live && !playing && <button type="button" className="sr-now" onClick={goLive}>Now</button>}
      </div>
    </aside>
  );
}
