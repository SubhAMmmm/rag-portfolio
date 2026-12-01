import React, { useCallback, useEffect, useRef, useState } from "react";
import { blip } from "../lib/sound.js";
import { reduceMotion } from "../lib/ui.jsx";

/* Big printing show for resume downloads: whenever any resume PDF link is clicked (header printer, contact
   button, chat link, terminal `download`), a large printer rises, prints the resume page line by line, and
   the page lifts off with a "downloaded" badge. The download itself starts immediately; click to skip. */

const PRINT_MS = 1900, TOTAL_MS = 3900;

export default function PrintShow() {
  const [run, setRun] = useState(0);          // 0 = hidden; increments per show so animations restart
  const [phase, setPhase] = useState("");     // print | fly | out
  const timers = useRef([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const close = useCallback(() => { clear(); setPhase("out"); timers.current.push(setTimeout(() => { setRun(0); setPhase(""); }, 380)); }, []);

  const show = useCallback(() => {
    if (reduceMotion) return;
    clear();
    setRun(r => r + 1); setPhase("print");
    // printer head clicks while the page feeds
    for (let i = 0; i < 14; i++) timers.current.push(setTimeout(() => blip(i % 2 ? 1500 : 1180, .018, .025), 250 + i * 115));
    timers.current.push(setTimeout(() => { setPhase("fly"); blip(880, .04, .12); setTimeout(() => blip(1320, .04, .16), 120); }, PRINT_MS + 250));
    timers.current.push(setTimeout(close, TOTAL_MS));
  }, [close]);

  // any click on a resume PDF download link (also the terminal's programmatic one) starts the show
  useEffect(() => {
    const onClick = e => {
      const a = e.target.closest && e.target.closest("a[download]");
      if (a && /\.pdf($|\?)/i.test(a.getAttribute("href") || "")) show();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [show]);
  useEffect(() => {
    if (!run) return;
    const esc = e => { if (e.key === "Escape") close(); };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [run, close]);
  useEffect(() => () => clear(), []);

  if (!run) return null;
  return (
    <div className={"ps-wrap ps-" + phase} key={run} onClick={close} role="status" aria-live="polite">
      <span className="ps-sr">Downloading Subham Sahu’s resume</span>
      <div className="ps-stage" aria-hidden="true">
        {/* the page: rises out of the slot in feed steps, then lifts off */}
        <div className="ps-feed">
          <div className="ps-page">
            <div className="ps-head"><b>Subham Sahu</b><i>DevOps &amp; GenAI Engineer · Bhubaneswar</i></div>
            {[["Experience", [92, 78, 85, 60]], ["Projects", [88, 70, 80]], ["Skills", [75, 90, 55]]].map(([h, ls], k) => (
              <div className="ps-sec" key={h} style={{ "--k": k }}>
                <em>{h}</em>
                {ls.map((w, j) => <span key={j} style={{ width: w + "%" }} />)}
              </div>
            ))}
            <div className="ps-stamp">PDF ✓</div>
          </div>
        </div>
        {/* the printer front (drawn over the bottom of the page) */}
        <div className="ps-printer">
          <div className="ps-top"><i className="ps-slot" /></div>
          <div className="ps-body">
            <i className="ps-led" /><i className="ps-led ps-led2" />
            <i className="ps-screen">PRINTING</i>
            <i className="ps-btn" /><i className="ps-btn" />
          </div>
          <div className="ps-tray" />
        </div>
        <div className="ps-done"><span>✓</span> Resume downloaded</div>
      </div>
      <p className="ps-skip">click anywhere to close</p>
    </div>
  );
}
