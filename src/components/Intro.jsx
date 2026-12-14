import React, { useEffect, useRef, useState } from "react";
import { bus, reduceMotion } from "../lib/ui.jsx";

/* The welcome, once per browser session: a quiet screen in the site's own paper and ink. A still gold ship's helm,
   "Welcome" rising in letter by letter, a gold sea line wiping in beneath it; then a porthole opens at the helm's hub,
   a round window rimmed in gold that widens until the whole portfolio shows through. Every moving part animates
   transform or opacity only (the porthole is a sheet of paper with a small round hole, scaled up, and a gold ring
   scaled up with it), so it all runs on the compositor and stays smooth even while the page is busy underneath;
   nothing on the page moves until it has gone. A tap, click or key skips it; nobody who asks for reduced motion
   sees it. */
const KEY = "intro-seen";
export const introOn = typeof window !== "undefined" && !reduceMotion && (() => {
  try { return !sessionStorage.getItem(KEY); } catch { return false; }
})();
// the navbar stays hidden under the welcome (it otherwise peeks through at the top edge) until the screen is gone
if (introOn) document.documentElement.setAttribute("data-intro", "");

const WORD = "Welcome";
const HOLD = 2300, OPEN = 1050;                // ms from the start to the porthole opening; how long it takes to open
const HOLE = 20;                               // the porthole's radius before it opens, px (matches the CSS); under the helm

export default function Intro() {
  const [phase, setPhase] = useState(introOn ? "wait" : "done");    // wait | go | lift | done
  const lift = useRef(() => {}), box = useRef(null);
  useEffect(() => {
    if (!introOn) return;
    try { sessionStorage.setItem(KEY, "1"); } catch { /* private mode */ }
    const root = document.documentElement, was = root.style.overflow;
    root.style.overflow = "hidden";                                    // the page (and Lenis) hold still underneath
    let ts = [], lifting = false, started = false, r1 = 0, r2 = 0;
    const at = (ms, f) => ts.push(setTimeout(f, ms));
    const clear = () => { ts.forEach(clearTimeout); ts = []; };
    // SVG's own <animate> loops (the pirate's flag) ignore CSS pausing and repaint every frame: they hold still
    // under the welcome too, and pick up again once it has gone
    let smil = [];
    const hold = () => {
      smil = [...new Set([...document.querySelectorAll("animate,animateTransform,animateMotion")].map(a => {
        let s = a.ownerSVGElement; while (s && s.ownerSVGElement) s = s.ownerSVGElement; return s;
      }).filter(Boolean))];
      smil.forEach(s => s.pauseAnimations());
    };
    const release = () => { smil.forEach(s => s.unpauseAnimations()); smil = []; };
    // where the porthole opens (the helm's hub, from layout boxes, so the helm's own entrance doesn't skew it), and how
    // far it has to grow to clear the farthest corner of the screen; set up ahead so its layers are drawn before it opens
    let grow = 1;
    const place = () => {
      const w = box.current, card = w && w.querySelector(".wl-card"), helm = w && w.querySelector(".wl-helm");
      if (!card || !helm) return;
      const c = card.getBoundingClientRect(), W = innerWidth, H = innerHeight;
      const cx = c.left + helm.offsetLeft + helm.offsetWidth / 2, cy = c.top + helm.offsetTop + helm.offsetHeight / 2;
      const far = Math.ceil(Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy))) + 4;
      grow = far / (HOLE - 2);                                         // the hole's soft edge clears the corners too
      w.style.setProperty("--cx", cx.toFixed(1) + "px"); w.style.setProperty("--cy", cy.toFixed(1) + "px");
      w.style.setProperty("--far", far + "px"); w.style.setProperty("--ring", (HOLE * grow).toFixed(1) + "px");
      w.querySelector(".wl-ring").style.transform = `scale(${(1 / grow).toFixed(5)})`;
    };
    lift.current = () => {
      if (lifting) return; lifting = true; clear();
      const w = box.current;
      if (w) {
        place();
        const ease = "cubic-bezier(.6,0,.2,1)";
        w.querySelector(".wl-iris").animate([{ transform: "scale(1)" }, { transform: `scale(${grow.toFixed(3)})` }],
          { duration: OPEN, easing: ease, fill: "forwards" });
        w.querySelector(".wl-ring").animate([
          { transform: `scale(${(1 / grow).toFixed(5)})`, opacity: 1 }, { opacity: 1, offset: .55 }, { transform: "scale(1)", opacity: 0 }
        ], { duration: OPEN, easing: ease, fill: "forwards" });
      }
      setPhase("lift");
      // only once the screen is gone does the page come back to life: the navbar, scrolling and the helm's turn
      at(OPEN, () => {
        root.style.overflow = was; root.removeAttribute("data-intro"); release();
        setPhase("done"); bus.emit("intro:open"); bus.emit("intro:done");
      });
    };
    // it starts once the page's first heavy render is over and the fonts are in, so the first frames aren't dropped
    const start = () => {
      if (started || lifting) return; started = true;
      place(); hold(); setPhase("go"); at(HOLD, () => lift.current());
    };
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([fonts, new Promise(r => setTimeout(r, 900))]).then(() => { r1 = requestAnimationFrame(() => { r2 = requestAnimationFrame(start); }); });
    const onKey = e => { if (!["Shift", "Control", "Alt", "Meta"].includes(e.key)) lift.current(); };
    addEventListener("keydown", onKey);
    return () => { started = true; cancelAnimationFrame(r1); cancelAnimationFrame(r2); clear(); removeEventListener("keydown", onKey); root.style.overflow = was; root.removeAttribute("data-intro"); release(); };
  }, []);

  if (phase === "done") return null;
  return (
    <div ref={box} className={"welcome " + phase} onPointerDown={() => lift.current()} role="presentation">
      <div className="wl-iris" aria-hidden="true" /><div className="wl-ring" aria-hidden="true" />
      <div className="wl-card" aria-hidden="true">
        {/* animations sit on plain divs: Chrome won't run an <svg>'s own transform on the compositor */}
        <div className="wl-helm"><svg viewBox="-50 -50 100 100">
          {Array.from({ length: 8 }, (_, k) => <g key={k} transform={`rotate(${k * 45 + 22.5})`}><path d="M0,-10 V-39" /><circle cy="-42" r="5" /></g>)}
          <circle r="27" className="rim" /><circle r="20" className="rim2" /><circle r="7" className="hub" />
        </svg></div>
        <div className="wl-word">{[...WORD].map((c, k) => <span key={k} style={{ "--k": k }}>{c}</span>)}</div>
        {/* the sea line wipes in: its frame slides right as the line inside slides back, so the line itself stays put */}
        <div className="wl-sea"><div><div><svg viewBox="0 0 240 16" preserveAspectRatio="none">
          <path d="M2,8 C22,0 38,0 58,8 S98,16 118,8 S158,0 178,8 S218,16 238,8" />
        </svg></div></div></div>
      </div>
      <p className="wl-by" aria-hidden="true"><span>Subham Sahu</span><i>·</i><span>DevOps &amp; GenAI engineer</span></p>
      <p className="sr-only" role="status">Welcome. Loading Subham Sahu’s portfolio.</p>
    </div>
  );
}
