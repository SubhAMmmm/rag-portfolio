import React, { useEffect, useState } from "react";
import { ResumeIconButton } from "./ResumeButton.jsx";
import { bus } from "../lib/ui.jsx";

const STEPS = [["top", "plan"], ["work", "build"], ["prod", "test"], ["ask", "release"], ["skills", "deploy"], ["contact", "monitor"]];

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [pct, setPct] = useState(0);
  const [stage, setStage] = useState("plan");
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  useEffect(() => {
    const on = () => {
      setScrolled(scrollY > 8);
      const max = document.documentElement.scrollHeight - innerHeight;
      setPct(max > 0 ? Math.min(100, Math.round(scrollY / max * 100)) : 100);
      let st = "plan"; for (const [id, s] of STEPS) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < innerHeight * .5) st = s; }
      setStage(st);
    };
    on(); addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, []);
  return (
    <>
      <header className={"nav" + (scrolled ? " scrolled" : "")} data-component="Nav">
        <div className="wrap">
          <a className="mark" href="#top">Subham<span>.dev</span></a>
          <ul>
            <li><a href="#work">Work</a></li>
            <li><a href="#ask">Ask</a></li>
            <li className="hide-sm"><a href="#skills">Skills</a></li>
            <li><a href="#contact">Contact</a></li>
          </ul>
          <ResumeIconButton />
          <button className="term-nav" onClick={() => bus.emit("term:open")} aria-label="Open terminal"><span aria-hidden="true">&gt;_</span><em>Terminal</em></button>
          <button className="kbd-btn" onClick={() => bus.emit("palette:open")} aria-label="Open command menu"><span>Commands</span> <kbd>{isMac ? "⌘K" : "Ctrl K"}</kbd></button>
          <button className="theme-btn" onClick={() => bus.emit("theme")} aria-label="Switch colour theme">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg>
          </button>
        </div>
        <div className="deploy-bar" aria-hidden="true"><i style={{ width: pct + "%" }} /></div>
      </header>
      <div className={"deploy-pill" + (pct >= 99 ? " done" : "")} aria-hidden="true"><span className="dp-dot" /><span>{pct >= 99 ? "deployed ✓ thanks for reading" : `deploying page · ${stage} · ${pct}%`}</span></div>
    </>
  );
}
