import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ResumeIconButton } from "./ResumeButton.jsx";
import { bus } from "../lib/ui.jsx";

const LINKS = [["work", "Work"], ["ask", "Ask"], ["skills", "Skills", "hide-sm"], ["contact", "Contact"]];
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
    };
    on(); addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, []);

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
          <a className="mark" href="#top" aria-label="Subham.dev, back to top">
            <span aria-hidden="true">S</span><span className="mk-fold" aria-hidden="true">ubham</span><span className="mk-dot" aria-hidden="true">.</span><span className="mk-fold mk-tld" aria-hidden="true">dev</span>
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
          <ResumeIconButton />
          <button className="term-nav" onClick={() => bus.emit("term:open")} aria-label="Open terminal"><span aria-hidden="true"><i className="tn-gt">&gt;</i><i className="tn-cur">_</i></span><em><i className="tn-type">Terminal</i></em></button>
          <button className="kbd-btn" onClick={() => bus.emit("palette:open")} aria-label="Open command menu"><span>Commands</span> <kbd><i className="keycap keycap-mod">{isMac ? "⌘" : "Ctrl"}</i><i className="keycap keycap-k">K</i></kbd></button>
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
