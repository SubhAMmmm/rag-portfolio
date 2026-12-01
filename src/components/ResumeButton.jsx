import React, { useEffect, useRef, useState } from "react";
import { RESUME_PDF, RESUME_FILE } from "../lib/data.js";
import { reduceMotion } from "../lib/ui.jsx";

/** Resume download: a little document that "prints" on hover and fills with progress on click. */
export default function ResumeButton({ className = "", variant = "card" }) {
  const [state, setState] = useState("idle"); // idle -> loading -> done -> idle
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const onClick = () => {
    if (state !== "idle") return;
    timers.current.forEach(clearTimeout);
    setState("loading");
    timers.current = [
      setTimeout(() => setState("done"), reduceMotion ? 0 : 1100),
      setTimeout(() => setState("idle"), reduceMotion ? 2000 : 3400)
    ];
  };
  const label = state === "loading" ? "Downloading…" : state === "done" ? (variant === "pill" ? "Downloaded" : "Saved to your device") : "Download resume";

  return (
    <a className={"rbtn rbtn-" + variant + " " + className} data-state={state} href={RESUME_PDF} download={RESUME_FILE} onClick={onClick} aria-label="Download Subham's resume, PDF">
      <span className="rb-fill" aria-hidden="true" />
      <span className="rb-doc" aria-hidden="true">
        <svg viewBox="0 0 40 48">
          <path className="rb-page" d="M6 2h20l10 10v32a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z" />
          <path className="rb-fold" d="M26 2v8a2 2 0 0 0 2 2h8" />
          <rect className="rb-line l1" x="9" y="17" width="16" height="2.6" rx="1.3" />
          <rect className="rb-line l2" x="9" y="23" width="22" height="2.6" rx="1.3" />
          <rect className="rb-line l3" x="9" y="29" width="19" height="2.6" rx="1.3" />
          <rect className="rb-tag" x="1" y="34" width="22" height="10" rx="2.5" />
          <text className="rb-tag-t" x="12" y="39.4">PDF</text>
        </svg>
      </span>
      <span className="rb-text">
        <b aria-live="polite">{label}</b>
        {variant === "card" && <small>Subham Sahu · 1 page · 155 KB</small>}
      </span>
      <span className="rb-go" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path className="rb-arrow" d="M12 4v11M7 10.5l5 5 5-5" />
          <path className="rb-base" d="M5 20h14" />
          <path className="rb-check" d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
    </a>
  );
}

/** Compact icon version for the header: a document with a dropping arrow, a tooltip, and a tick once downloaded. */
export function ResumeIconButton() {
  const [state, setState] = useState("idle");
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const onClick = () => {
    if (state !== "idle") return;
    setState("loading");
    timers.current = [
      setTimeout(() => setState("done"), reduceMotion ? 0 : 900),
      setTimeout(() => setState("idle"), reduceMotion ? 1800 : 2800)
    ];
  };
  return (
    <a className="rib rib-printer" data-state={state} href={RESUME_PDF} download={RESUME_FILE} onClick={onClick} aria-label="Download resume (PDF)">
      {/* a tiny printer: the page peeks out, prints on hover, feeds out and lifts off on click */}
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <g className="rp-paper">
          <rect x="9.5" y="2" width="13" height="15" rx="1.4" className="rp-sheet" />
          <path className="rp-line l1" d="M12 6h8" /><path className="rp-line l2" d="M12 8.8h6.5" /><path className="rp-line l3" d="M12 11.6h7.5" />
          <path className="rp-tick" d="M12.3 8.6l2.6 2.6 4.8-5" />
        </g>
        <rect x="3.5" y="13" width="25" height="12" rx="3.2" className="rp-body" />
        <rect x="8" y="12.2" width="16" height="2.6" rx="1.3" className="rp-slot" />
        <rect x="7" y="17.6" width="6" height="1.8" rx=".9" className="rp-key" />
        <circle cx="24" cy="18.5" r="1.4" className="rp-led" />
        <rect x="8.5" y="24" width="15" height="3.4" rx="1.2" className="rp-tray" />
      </svg>
      <span className="rib-tip" role="tooltip">{state === "loading" ? "Printing…" : state === "done" ? "Downloaded ✓" : "Download resume"}</span>
    </a>
  );
}
