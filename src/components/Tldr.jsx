import React, { useCallback, useEffect, useRef, useState } from "react";
import { EMAIL } from "../lib/data.js";
import { bus, copyText, useToast } from "../lib/ui.jsx";

const SLIDE_MS = 5000; // 6 slides × 5 s = 30 s
const SLIDES = [
  { big: "Subham Sahu", kicker: "DevOps & GenAI Engineer, Bhubaneswar", body: "2+ years shipping CI/CD, Terraform, and Azure and AWS infrastructure, and building production GenAI for Coca-Cola, VISA, and Johnson & Johnson." },
  { big: "−70%", kicker: "Klarifai Notebook", body: "Cut document parsing costs by about 70% on a multimodal agentic RAG platform he built with LangGraph, Azure OpenAI, Gemini, pgvector, and FAISS." },
  { big: "<30 min", kicker: "Coca-Cola RCG Platform", body: "Release lead time per deployment, with every DEV → UAT → PROD promotion gated by PR and environment approvals." },
  { big: "1 apply", kicker: "VISA Process Automation", body: "The whole Azure stack written in Terraform, with 7+ event-driven FastAPI microservices that ship independently." },
  { big: "0 → AWS", kicker: "MarinkAI Platform", body: "Designed the AWS architecture from scratch. Every merge deploys automatically, and no secrets live in code." },
  { big: "Let’s talk", kicker: "B.Tech CSE, CGPA 8.54 · Microsoft Certified", body: "Open to DevOps, platform, and GenAI engineering roles.", cta: true }
];

export default function Tldr() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const ret = useRef(null), boxRef = useRef(null), last = useRef(0), raf = useRef(0);

  useEffect(() => bus.on("tldr:open", () => { ret.current = document.activeElement; setI(0); setElapsed(0); setPaused(false); setOpen(true); }), []);
  useEffect(() => { if (open) boxRef.current?.focus(); }, [open]);
  const close = useCallback(() => { setOpen(false); ret.current?.focus?.({ preventScroll: true }); }, []);
  const go = useCallback(n => { setElapsed(0); setI(Math.max(0, Math.min(SLIDES.length - 1, n))); }, []);

  useEffect(() => {
    if (!open || paused) return;
    last.current = performance.now();
    const tick = t => {
      const dt = t - last.current; last.current = t;
      setElapsed(e => {
        const n = e + dt;
        if (n >= SLIDE_MS) { setI(x => { if (x >= SLIDES.length - 1) { setPaused(true); return x; } return x + 1; }); return 0; }
        return n;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [open, paused]);

  if (!open) return null;
  const s = SLIDES[i];
  const total = Math.max(0, 30 - Math.floor((i * SLIDE_MS + elapsed) / 1000));
  const onKey = e => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowRight") go(i + 1);
    else if (e.key === "ArrowLeft") go(i - 1);
    else if (e.key === " ") { e.preventDefault(); setPaused(p => !p); }
  };
  const onTap = e => {
    if (e.target.closest("button,a")) return;
    const r = e.currentTarget.getBoundingClientRect();
    go(e.clientX - r.left < r.width / 3 ? i - 1 : i + 1);
  };
  return (
    <div className="modal-back story-back" onClick={e => e.target === e.currentTarget && close()}>
      <div className="story" role="dialog" aria-modal="true" aria-label="The 30-second version" tabIndex={-1} ref={boxRef} onKeyDown={onKey}
        onPointerEnter={() => setPaused(true)} onPointerLeave={() => i < SLIDES.length - 1 && setPaused(false)}>
        <div className="story-bars" aria-hidden="true">
          {SLIDES.map((_, j) => <span key={j}><i style={{ width: j < i ? "100%" : j === i ? `${(elapsed / SLIDE_MS) * 100}%` : "0%" }} /></span>)}
        </div>
        <div className="story-top">
          <span>{total}s left{paused ? ", paused" : ""}</span>
          <span className="story-ctrl">
            <button type="button" onClick={() => setPaused(p => !p)} aria-label={paused ? "Play" : "Pause"}>{paused ? "▶" : "❚❚"}</button>
            <button type="button" onClick={close} aria-label="Close">✕</button>
          </span>
        </div>
        <div className="story-body" onClick={onTap} aria-live="polite">
          <p className="story-kicker" key={"k" + i}>{s.kicker}</p>
          <h2 className="story-big" key={"b" + i}>{s.big}</h2>
          <p className="story-text" key={"t" + i}>{s.body}</p>
          {s.cta && <div className="story-cta">
            <a className="btn btn-solid" href={`mailto:${EMAIL}`}>Email Subham</a>
            <button className="btn btn-ghost" type="button" onClick={async () => toast((await copyText(EMAIL)) ? "Email copied" : "Couldn’t copy.")}>Copy email</button>
            <button className="btn btn-ghost" type="button" onClick={() => { close(); setTimeout(() => bus.emit("term:open"), 80); }}>Open terminal</button>
          </div>}
        </div>
        <p className="story-hint">Tap the right side for next, the left for back. Hover to pause.</p>
      </div>
    </div>
  );
}
