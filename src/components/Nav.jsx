import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ResumeIconButton } from "./ResumeButton.jsx";
import { bus, reduceMotion } from "../lib/ui.jsx";
import { blip } from "../lib/sound.js";

// [section id, label, class, short label for the phone dock]
const LINKS = [["work", "Work"], ["prod", "Lab"], ["ask", "Ask"], ["skills", "Skills", "hide-sm"], ["contact", "Contact"]];
// phone helm menu: the sections rise from the wheel as a stack of signal flags in the site's own colours, each square
// centred on the wheel with its name beside it (x of the flag's left edge, y of its centre, from the wheel's centre;
// y is flipped upward in the dock). Page order from the top.
const FLAG = 34, FLAG_GAP = 44;
const FAN = LINKS.map((_, i) => [-FLAG / 2, 52 + (LINKS.length - 1 - i) * FLAG_GAP]);
const NAVY = "#1A2042", GOLD = "#E8B44A", SEA = "#0D756E", RED = "#C2412D", CREAM = "#FFF8EA";
/** each flag's field: a code-flag style pattern in the site palette */
const FLAG_FIELD = {
  work: <><rect width="34" height="34" fill={NAVY} /><rect x="4.5" y="4.5" width="25" height="25" fill="none" stroke={GOLD} strokeWidth="3" /></>,
  prod: <><rect width="34" height="34" fill={CREAM} /><path d="M0 0h34L0 34z" fill={RED} /></>,
  ask: <><rect width="34" height="34" fill={CREAM} /><rect width="17" height="34" fill={SEA} /></>,
  skills: <><rect width="34" height="34" fill={GOLD} /><path d="M14 0h6v34h-6zM0 14h34v6H0z" fill={NAVY} /></>,
  contact: <><rect width="34" height="34" fill={NAVY} /><rect y="7" width="34" height="20" fill={CREAM} /><rect y="13.5" width="34" height="7" fill={RED} /></>,
};
const SEC_ICON = {
  work: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5h6v2M3 12h18" /></>,
  prod: <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9" />,
  ask: <path d="M4 5h16v11H9l-5 4z" />,
  skills: <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z" />,
  contact: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
};
/** Divider logo: a tall condensed SUBHAM, a thin gold bar, then a small mono "dev". "UBHAM" is revealed by a
    scramble-decode (each letter flickers through random characters, then locks in, left to right) on load and on hover;
    in the floating pill it folds away so the logo becomes "S | dev". */
const WORD = "UBHAM";
const NOISE = "ABCDEFGHKMNPQRSTUVWXYZ#$%&@+=?0123456789";
function useWrite() {
  const [run, setRun] = useState(0), last = useRef(0);
  const [chars, setChars] = useState(() => WORD.split("").map(() => " "));
  const [locked, setLocked] = useState(0);   // how many letters (from the left) have locked in
  useEffect(() => {
    let off = false;
    const go = () => { if (!off) setRun(r => r || 1); };
    const t = setTimeout(go, 1800);
    (document.fonts && document.fonts.load ? document.fonts.load('400 32px "Bebas Neue"') : Promise.resolve()).then(go, go);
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

function Mark() {
  const write = useWrite();
  return (
    <a className="mark mark-div" href="#top" aria-label="Subham.dev, back to top" onMouseEnter={write.replay} onFocus={write.replay}>
      <span className={"mk-div" + (write.run ? "" : " mk-wait")} aria-hidden="true">
        <span className="mk-s">S</span>
        <span className="mk-rest">{write.chars.map((ch, i) => <i key={i} data-c={WORD[i]} className={i < write.locked ? "ok" : "scr"}><span>{ch}</span></i>)}</span>
        <span className="mk-bar" />
        <span className="mk-tld">dev</span>
      </span>
    </a>
  );
}

const STEPS = [["top", "plan"], ["work", "build"], ["prod", "test"], ["ask", "release"], ["skills", "deploy"], ["contact", "monitor"]];

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [island, setIsland] = useState(false);
  // phone: leaving the dock is two clean steps (dock slides away, then the full bar drops in) instead of one morph
  const [undock, setUndock] = useState(false), [back, setBack] = useState(false);
  const isl = useRef(false), dockT = useRef([]);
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
      // a little hysteresis so it never flickers at the threshold; on phones the dock leaves earlier, so the full bar
      // is already back in place by the time a scroll up reaches the top
      const phone = matchMedia("(max-width:640px)").matches;
      const want = isl.current ? scrollY > (phone ? 190 : 100) : scrollY > (phone ? 230 : 140);
      if (want !== isl.current) {
        isl.current = want;
        dockT.current.forEach(clearTimeout); dockT.current = [];
        setBack(false);
        if (!want && !reduceMotion && phone) {
          setUndock(true);
          dockT.current = [
            setTimeout(() => { setUndock(false); setIsland(false); setBack(true); }, 180),
            setTimeout(() => setBack(false), 620)
          ];
        } else { setUndock(false); setIsland(want); }
      }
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
    return () => { cancelAnimationFrame(raf); dockT.current.forEach(clearTimeout); removeEventListener("scroll", tick); removeEventListener("resize", tick); };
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
      <header className={"nav" + (scrolled ? " scrolled" : "") + (island ? " island" : "") + (undock ? " undock" : "") + (back ? " back" : "")} data-component="Nav">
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
            {/* packet travel: a glowing data packet zips along a wire to the clicked link, which pings when it lands */}
            {pkt && <li className="nav-pkt-layer" aria-hidden="true" key={pkt.k} style={{ "--pf": pkt.from + "px", "--pt": pkt.to + "px", "--pd": pkt.dur + "ms" }}>
              <span className="pk-wire" style={{ left: Math.min(pkt.from, pkt.to), width: Math.abs(pkt.to - pkt.from) }} />
              <span className={"pk-dot" + (pkt.to < pkt.from ? " back" : "")}><i /></span>
              <span className="pk-ring" />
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
              <span className="nd-label" key={cur ? cur[0] : "none"}>{cur ? cur[3] || cur[1] : "Sail"}</span>
            </button>
            <div className="helm-fan" role="menu">
              {LINKS.map(([id, label], i) => (
                <a key={id} role="menuitem" href={"#" + id} className={active === id ? "on" : undefined} aria-current={active === id ? "location" : undefined}
                  style={{ "--x": FAN[i][0] + "px", "--y": FAN[i][1] + "px", "--n": LINKS.length - 1 - i }} onClick={() => setOpen(false)}>
                  <svg className="hf-flag" viewBox="0 0 34 34" aria-hidden="true">{FLAG_FIELD[id]}<circle cx="17" cy="17" r="8.5" fill={CREAM} stroke={NAVY} strokeWidth="1.4" />
                    <g transform="translate(11 11) scale(.5)" fill="none" stroke={NAVY} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">{SEC_ICON[id]}</g>
                    <rect x=".75" y=".75" width="32.5" height="32.5" rx="2.5" fill="none" stroke={NAVY} strokeWidth="1.5" /></svg>
                  <span className="hf-name">{label}</span></a>
              ))}
            </div>
          </div>
          <ResumeIconButton />
          <button className="kbd-btn mech" onClick={() => bus.emit("palette:open")} onMouseEnter={() => { if (matchMedia("(hover:hover)").matches) { blip(1900, .018, .03); setTimeout(() => blip(1700, .018, .03), 260); } }} aria-label="Open command menu"><svg className="mk-spy" viewBox="0 0 30 14" aria-hidden="true"><rect className="sp-t3" x="19" y="4.5" width="9" height="5" rx="1" /><rect className="sp-t2" x="10" y="3.5" width="10" height="7" rx="1" /><rect className="sp-body" x="1" y="2" width="10" height="10" rx="1.5" /><circle className="sp-lens" cx="3.4" cy="7" r="1.7" /><circle className="sp-glint" cx="2.9" cy="6.4" r=".6" /></svg><span>Commands</span> <kbd><i className="keycap keycap-mod">{isMac ? "⌘" : "Ctrl"}</i><i className="keycap keycap-k">K</i></kbd><i className="keycap keycap-cmd" aria-hidden="true">⌘</i></button>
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
