import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ResumeIconButton } from "./ResumeButton.jsx";
import { bus } from "../lib/ui.jsx";

const LINKS = [["work", "Work"], ["ask", "Ask"], ["skills", "Skills", "hide-sm"], ["contact", "Contact"]];
// phone helm menu: the four sections fan out below the wheel like spoke ends
const FAN = [150, 113, 67, 30].map(a => [Math.round(Math.cos(a * Math.PI / 180) * 104), Math.round(Math.sin(a * Math.PI / 180) * 96) + 14]);
/** "Subham" as an ink signature: each letter's outline is traced by the pen in turn, then the ink fills in.
    Plays on load and again on hover. Measures itself once the script font has loaded, so it can fold to just
    the "S" inside the floating pill. */
const SIG = "Subham";
function useSignature() {
  const ref = useRef(null);
  const [m, setM] = useState({ w: 110, s: 17 });
  const [run, setRun] = useState(0), last = useRef(performance.now());
  useLayoutEffect(() => {
    let off = false;
    // measure the signed word; repeat whenever fonts finish loading so a late font never leaves it cut short
    const measure = () => { const t = ref.current; if (!t || off) return; try { const w = Math.ceil(Math.max(t.getComputedTextLength(), t.getBBox().width)) + 10, sw = Math.ceil(t.getSubStringLength(0, 1)); setM(o => (o.w === w && o.s === sw) ? o : { w, s: sw }); } catch { /* not rendered yet */ } };
    const fonts = document.fonts;
    const first = fonts && fonts.load ? fonts.load('700 28px "Dancing Script"') : Promise.resolve();
    first.then(() => { measure(); setRun(r => r + 1); last.current = performance.now(); });
    fonts && fonts.ready && fonts.ready.then(measure);
    fonts && fonts.addEventListener && fonts.addEventListener("loadingdone", measure);
    const t1 = setTimeout(measure, 1500), t2 = setTimeout(measure, 4000);
    return () => { off = true; clearTimeout(t1); clearTimeout(t2); fonts && fonts.removeEventListener && fonts.removeEventListener("loadingdone", measure); };
  }, []);
  useLayoutEffect(() => { const t = ref.current; if (!t) return; try { const w = Math.ceil(Math.max(t.getComputedTextLength(), t.getBBox().width)) + 10; if (w > m.w) setM(o => ({ ...o, w })); } catch { /* ignore */ } });
  const replay = () => { if (performance.now() - last.current > 1900) { last.current = performance.now(); setRun(r => r + 1); } };
  return { replay, run, el: (
    <span className="mk-sig" style={{ "--sw": m.w + "px", "--ss": m.s + "px" }} aria-hidden="true">
      <svg key={run} width={m.w} height="36" viewBox={`0 0 ${m.w} 36`}>
        <text ref={ref} x="2" y="27" className="mk-ink">{SIG.split("").map((c, i) => <tspan key={i} style={{ animationDelay: (i * .16).toFixed(2) + "s, " + (.95 + i * .05).toFixed(2) + "s" }}>{c}</tspan>)}</text>
      </svg>
    </span>
  ) };
}

const STEPS = [["top", "plan"], ["work", "build"], ["prod", "test"], ["ask", "release"], ["skills", "deploy"], ["contact", "monitor"]];

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [island, setIsland] = useState(false);
  const [pct, setPct] = useState(0);
  const [stage, setStage] = useState("plan");
  const [active, setActive] = useState("");
  const [hover, setHover] = useState("");
  const [blob, setBlob] = useState(null);
  const [pos, setPos] = useState({});
  const [mx, setMx] = useState(0);
  const [open, setOpen] = useState(false);   // phone: floating section dropdown
  const dropRef = useRef(null), openY = useRef(0);
  const ulRef = useRef(null);
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const sig = useSignature();
  useEffect(() => {
    const on = () => {
      setScrolled(scrollY > 8);
      setIsland(scrollY > 140);
      const max = document.documentElement.scrollHeight - innerHeight;
      setPct(max > 0 ? Math.min(100, Math.round(scrollY / max * 100)) : 100);
      let st = "plan"; for (const [id, s] of STEPS) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < innerHeight * .5) st = s; }
      setStage(st);
      let a = ""; for (const [id] of LINKS) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < innerHeight * .45) a = id; }
      setActive(a);
      if (Math.abs(scrollY - openY.current) > 40) setOpen(false);
    };
    on(); addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const away = e => { if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false); };
    const esc = e => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away); addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); removeEventListener("keydown", esc); };
  }, [open]);
  const cur = LINKS.find(([id]) => id === active);

  // liquid blob: measure the target link; the leading edge moves first, the trailing edge catches up
  const target = hover || active;
  useLayoutEffect(() => {
    const ul = ulRef.current; if (!ul) return;
    const place = () => {
      const ps = {}; ul.querySelectorAll("li > a").forEach(el => { if (el.offsetWidth) ps[el.getAttribute("href").slice(1)] = el.parentElement.offsetLeft; });
      setPos(o => JSON.stringify(o) === JSON.stringify(ps) ? o : ps);
      const a = target && ul.querySelector(`a[href="#${target}"]`);
      if (!a || !a.offsetWidth) { setBlob(b => b && { ...b, on: false }); return; }
      const l = a.parentElement.offsetLeft, r = ul.clientWidth - l - a.offsetWidth;
      setBlob(b => ({ l, r, on: true, dir: !b || !b.on ? "" : l > b.l ? "right" : l < b.l ? "left" : b.dir }));
    };
    place();
    const ro = new ResizeObserver(place); ro.observe(ul);
    return () => ro.disconnect();
  }, [target, island]);

  return (
    <>
      <header className={"nav" + (scrolled ? " scrolled" : "") + (island ? " island" : "")} data-component="Nav">
        <div className="wrap">
          <a className="mark mark-sig" href="#top" aria-label="Subham.dev, back to top" onMouseEnter={sig.replay} onFocus={sig.replay}>
            {sig.el}<span key={"d" + sig.run} className="mk-dot" aria-hidden="true">.</span><span key={"t" + sig.run} className="mk-fold mk-tld" aria-hidden="true">dev</span>
          </a>
          <ul ref={ulRef} onMouseLeave={() => { setHover(""); setMx(0); }}
            onMouseMove={e => { const a = e.target.closest && e.target.closest("li > a"); if (!a) return; const r = a.getBoundingClientRect(); setMx(Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2)))); }} className={blob ? (blob.dir || "") + (blob.on ? " has-blob" : "") : undefined}
            style={blob ? { "--bl": blob.l + "px", "--br": blob.r + "px", "--mx": (mx * 10).toFixed(1) + "px" } : undefined}>
            <span className="nav-blob" aria-hidden="true"><i key={target || "none"} className="nav-goo"><i className="nav-sheen" /></i></span>
            {LINKS.map(([id, label, cls]) => (
              <li key={id} className={cls}>
                <a href={"#" + id} aria-current={active === id ? "location" : undefined}
                  onMouseEnter={() => setHover(id)} onFocus={() => setHover(id)} onBlur={() => setHover("")}>{label}</a>
              </li>
            ))}
            {/* the same labels in the contrast colour, clipped to the blob, so text stays readable wherever the blob is */}
            <li className="nav-ink" aria-hidden="true">
              {LINKS.map(([id, label]) => (
                <span key={id} className={hover === id ? "pull" : undefined} style={pos[id] == null ? { display: "none" } : { left: pos[id] }}>
                  {label}
                </span>
              ))}
            </li>
          </ul>
          <div className={"nav-drop" + (open ? " open" : "")} ref={dropRef}>
            <button type="button" className="helm-btn" aria-expanded={open} aria-haspopup="true" aria-label={"Jump to section" + (cur ? ", now on " + cur[1] : "")} onClick={() => { openY.current = scrollY; setOpen(o => !o); }}>
              <span className="helm-ic" style={{ "--rot": (pct * 7.2 + (open ? 180 : 0)) + "deg" }} aria-hidden="true">
                <svg viewBox="0 0 32 32">
                  {[0, 45, 90, 135, 180, 225, 270, 315].map(d => <g key={d} transform={`rotate(${d} 16 16)`}><path className="hs" d="M16 16V3.6" /><circle className="hk" cx="16" cy="3" r="1.9" /></g>)}
                  <circle className="hr" cx="16" cy="16" r="8.5" />
                  <circle className="hh" cx="16" cy="16" r="3" />
                </svg>
              </span>
              <span className="nd-label" key={cur ? cur[0] : "none"}>{cur ? cur[1] : "Sail"}</span>
            </button>
            <div className="helm-fan" role="menu">
              <svg className="helm-spokes" aria-hidden="true" width="1" height="1">
                {FAN.map(([x, y], i) => { const t = Math.max(.3, 36 / y); return <line key={i} x1={x * t} y1={y * t} x2={x * .76} y2={y * .76} style={{ "--n": i }} />; })}
              </svg>
              {LINKS.map(([id, label], i) => (
                <a key={id} role="menuitem" href={"#" + id} className={active === id ? "on" : undefined} aria-current={active === id ? "location" : undefined}
                  style={{ "--x": FAN[i][0] + "px", "--y": FAN[i][1] + "px", "--n": i }} onClick={() => setOpen(false)}>{label}</a>
              ))}
            </div>
          </div>
          <ResumeIconButton />
          <button className="term-nav term-rocket" onClick={() => bus.emit("term:open")} aria-label="Open terminal">
            {/* a little rocket on its pad: on hover it rumbles, blasts off with a flame trail, then drops back in and lands */}
            <span className="tr-pad" aria-hidden="true">
              <span className="tr-ship">
                <svg viewBox="0 0 20 28">
                  <path className="tr-body" d="M10 1C14.5 5 15.5 11 15 18H5C4.5 11 5.5 5 10 1Z" />
                  <circle className="tr-win" cx="10" cy="10" r="2.6" />
                  <path className="tr-fin" d="M5 13 1.5 19.5 5 19ZM15 13l3.5 6.5L15 19Z" />
                  <path className="tr-nozzle" d="M7 18h6l-1 2.4H8Z" />
                </svg>
                <i className="tr-flame" />
              </span>
              <i className="tr-smoke" /><i className="tr-smoke s2" />
            </span>
            <span className="tr-gt" aria-hidden="true">&gt;_</span><em>Terminal</em>
          </button>
          <button className="kbd-btn mech" onClick={() => bus.emit("palette:open")} aria-label="Open command menu"><i className="mech-glow" aria-hidden="true" /><span>Commands</span> <kbd><i className="keycap keycap-mod">{isMac ? "⌘" : "Ctrl"}</i><i className="keycap keycap-k">K</i></kbd></button>
          <button className="theme-btn" onClick={() => bus.emit("theme")} aria-label="Switch colour theme">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><defs><mask id="tb-bite" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff" /><circle className="tb-bite" cx="25" cy="-1" r="5.2" fill="#000" /></mask></defs><circle className="tb-core" cx="12" cy="12" r="4.5" mask="url(#tb-bite)" /><path className="tb-rays" d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg>
          </button>
          <span className="island-prog" aria-hidden="true"><i style={{ width: pct + "%" }} /></span>
        </div>
        <div className="deploy-bar" aria-hidden="true"><i style={{ width: pct + "%" }} /></div>
      </header>
      <div className={"deploy-pill" + (pct >= 99 ? " done" : "")} aria-hidden="true"><span className="dp-dot" /><span>{pct >= 99 ? "deployed ✓ thanks for reading" : `deploying page · ${stage} · ${pct}%`}</span></div>
    </>
  );
}
