import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ResumeIconButton } from "./ResumeButton.jsx";
import { bus, reduceMotion } from "../lib/ui.jsx";
import { blip } from "../lib/sound.js";

const LINKS = [["work", "Work"], ["ask", "Ask"], ["skills", "Skills", "hide-sm"], ["contact", "Contact"]];
// phone helm menu: the four sections fan out below the wheel like spoke ends
const FAN = [150, 113, 67, 30].map(a => [Math.round(Math.cos(a * Math.PI / 180) * 104), Math.round(Math.sin(a * Math.PI / 180) * 96) + 14]);
/** Brand monogram: a rounded badge with a bold "S" and a gold dot (colours follow the theme). */
function MonoMark() {
  return (
    <span className="mk-mono" aria-hidden="true">
      <svg viewBox="0 0 64 64"><rect width="64" height="64" rx="16" className="mm-bg" /><text x="29" y="47" textAnchor="middle" className="mm-s">S</text><circle cx="48" cy="45" r="5.5" className="mm-dot" /></svg>
    </span>
  );
}

/** "Subham.dev" in a brush hand (Caveat Brush), revealed by a scramble-decode: every position flickers through random
    characters, then locks into its real letter, left to right. Plays on load (after the font) and again on hover. */
const WORD = "Subham.dev";
const NOISE = "abcdefghkmnopqrsuvwxyz#$%&@*+=?0123456789";
function useWrite() {
  const [run, setRun] = useState(0), last = useRef(0);
  const [chars, setChars] = useState(() => WORD.split("").map(() => " "));
  const [locked, setLocked] = useState(0);   // how many letters (from the left) have locked in
  useEffect(() => {
    let off = false;
    const go = () => { if (!off) setRun(r => r || 1); };
    const t = setTimeout(go, 1800);
    (document.fonts && document.fonts.load ? document.fonts.load('400 22px "Caveat Brush"') : Promise.resolve()).then(go, go);
    return () => { off = true; clearTimeout(t); };
  }, []);
  useEffect(() => {
    if (!run) return;
    last.current = performance.now();
    if (reduceMotion) { setChars(WORD.split("")); setLocked(WORD.length); return; }
    const t0 = performance.now(), START = 180, STEP = 75;
    const id = setInterval(() => {
      const el = performance.now() - t0, n = Math.max(0, Math.min(WORD.length, Math.floor((el - START) / STEP) + 1));
      setLocked(n);
      setChars(WORD.split("").map((c, i) => (i < n || c === ".") && i < n ? c : NOISE[(Math.random() * NOISE.length) | 0]));
      if (n >= WORD.length) clearInterval(id);
    }, 45);
    return () => clearInterval(id);
  }, [run]);
  const replay = () => { if (run && performance.now() - last.current > 1300) setRun(r => r + 1); };
  return { run, replay, chars, locked };
}

/** The logo link. Its scramble state lives here, so the ~22 updates a second re-render only the logo, not the navbar. */
function Mark() {
  const write = useWrite();
  return (
    <a className="mark mark-mono" href="#top" aria-label="Subham.dev, back to top" onMouseEnter={write.replay} onFocus={write.replay}>
      <MonoMark /><span className={"mk-word mk-hand" + (write.run ? "" : " mk-wait")} aria-hidden="true">
        {write.chars.map((ch, i) => <i key={i} data-c={WORD[i]} className={(i >= 6 ? "mk-tld" : "") + (i < write.locked ? " ok" : " scr")}><span>{ch}</span></i>)}
      </span>
    </a>
  );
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
    // run the scroll work at most once per frame (scroll events can fire many times per frame on Windows)
    let raf = 0;
    const tick = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; on(); }); };
    on(); addEventListener("scroll", tick, { passive: true }); addEventListener("resize", tick);
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", tick); removeEventListener("resize", tick); };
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
    // while the bar morphs into the pill its width changes every frame: re-measure at most once per frame
    let raf = 0;
    const ro = new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; place(); }); }); ro.observe(ul);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [target, island]);

  // packet travel: from the link you're on (or the logo) to the clicked one, then the page scrolls there
  const [pkt, setPkt] = useState(null);
  const pktT = useRef([]);
  useEffect(() => () => pktT.current.forEach(clearTimeout), []);
  const sendPacket = (e, id) => {
    const ul = ulRef.current, a = e.currentTarget, el = document.getElementById(id);
    if (reduceMotion || !ul || !el || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const mid = x => x.parentElement.offsetLeft + x.offsetWidth / 2;
    const fromA = active && active !== id && ul.querySelector(`a[href="#${active}"]`);
    const to = mid(a), from = fromA && fromA.offsetWidth ? mid(fromA) : -18;
    const dur = Math.round(Math.min(620, 240 + Math.abs(to - from) * 1.1));
    pktT.current.forEach(clearTimeout);
    setPkt({ k: Date.now(), from, to, dur });
    blip(1500, .02, .05);
    pktT.current = [
      setTimeout(() => { blip(1320, .03, .07); setTimeout(() => blip(1980, .03, .12), 70); }, dur),
      setTimeout(() => { el.scrollIntoView({ behavior: "smooth", block: "start" }); history.replaceState(null, "", "#" + id); }, dur + 140),
      setTimeout(() => setPkt(null), dur + 1300)
    ];
  };

  return (
    <>
      <header className={"nav" + (scrolled ? " scrolled" : "") + (island ? " island" : "")} data-component="Nav">
        <div className="wrap">
          <Mark />
          <ul ref={ulRef} onMouseLeave={() => { setHover(""); setMx(0); }}
            onMouseMove={e => { const a = e.target.closest && e.target.closest("li > a"); if (!a) return; const r = a.getBoundingClientRect(); setMx(Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2)))); }} className={blob ? (blob.dir || "") + (blob.on ? " has-blob" : "") : undefined}
            style={blob ? { "--bl": blob.l + "px", "--br": blob.r + "px", "--mx": (mx * 10).toFixed(1) + "px" } : undefined}>
            <span className="nav-blob" aria-hidden="true"><i key={target || "none"} className="nav-goo"><i className="nav-sheen" /></i></span>
            {LINKS.map(([id, label, cls]) => (
              <li key={id} className={cls}>
                <a href={"#" + id} aria-current={active === id ? "location" : undefined} onClick={e => sendPacket(e, id)}
                  onMouseEnter={() => setHover(id)} onFocus={() => setHover(id)} onBlur={() => setHover("")}>{label}</a>
              </li>
            ))}
            {/* packet travel: a glowing data packet zips along a wire to the clicked link, which answers "200 OK" */}
            {pkt && <li className="nav-pkt-layer" aria-hidden="true" key={pkt.k} style={{ "--pf": pkt.from + "px", "--pt": pkt.to + "px", "--pd": pkt.dur + "ms" }}>
              <span className="pk-wire" style={{ left: Math.min(pkt.from, pkt.to), width: Math.abs(pkt.to - pkt.from) }} />
              <span className={"pk-dot" + (pkt.to < pkt.from ? " back" : "")}><i /></span>
              <span className="pk-ring" />
              <span className="pk-ok">200 OK</span>
            </li>}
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
          <button className="term-nav" onClick={() => bus.emit("term:open")} aria-label="Open terminal"><span aria-hidden="true"><i className="tn-gt">&gt;</i><i className="tn-cur">_</i></span><em><i className="tn-type">Terminal</i></em></button>
          <button className="kbd-btn mech" onClick={() => bus.emit("palette:open")} onMouseEnter={() => { if (matchMedia("(hover:hover)").matches) { blip(1900, .018, .03); setTimeout(() => blip(1700, .018, .03), 260); } }} aria-label="Open command menu"><span>Commands</span> <kbd><i className="keycap keycap-mod">{isMac ? "⌘" : "Ctrl"}</i><i className="keycap keycap-k">K</i></kbd></button>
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
