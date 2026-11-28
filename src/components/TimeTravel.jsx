import React, { useMemo } from "react";
import { useTime } from "../lib/time.jsx";
import { solarElevation, sunTimes, fmtMin, phaseName } from "../lib/sun.js";

/* The horizon is the timeline: a thin day-and-night track along the bottom of the sky */
export default function TimeTravel() {
  const { minutes, live, playing, travel, goLive, playDay } = useTime();
  const sun = useMemo(() => sunTimes(), []);
  const e = solarElevation(minutes);
  const r = (sun.rise * 60 / 1440 * 100).toFixed(1), s = (sun.set * 60 / 1440 * 100).toFixed(1);
  return (
    <div className={"horizon" + (e < -4 ? " night" : "")} data-component="TimeTravel">
      <div className="hz-inner">
        <span className={"tt-live" + (live ? " on" : "")}><i aria-hidden="true" />{live ? "Live sky" : playing ? "Time-lapse" : "Time travel"}</span>
        <b className="hz-time" aria-live="polite">{fmtMin(minutes)} <small>{phaseName(e, minutes).toLowerCase()}</small></b>
        <div className="hz-track">
          <input type="range" min="0" max="1439" step="1" value={Math.round(minutes)} onChange={ev => travel(+ev.target.value)}
            title="Drag the sun to move the sky through the day" aria-label="Move the sky through the day" aria-valuetext={fmtMin(minutes)}
            style={{ "--rise": r + "%", "--set": s + "%" }} />
          <span className="hz-ticks" aria-hidden="true"><i style={{ left: "25%" }}>6 am</i><i style={{ left: "50%" }}>noon</i><i style={{ left: "75%" }}>6 pm</i></span>
        </div>
        <button type="button" className="hz-btn" onClick={playDay} disabled={playing} title="Play 24 hours">▶ Play a day</button>
        {!live && !playing && <button type="button" className="hz-btn" onClick={goLive}>Now</button>}
      </div>
    </div>
  );
}
