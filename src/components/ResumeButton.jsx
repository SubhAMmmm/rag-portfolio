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

/** Compact icon version for the header: a Kraken tentacle wrapped round the resume scroll, a tooltip, and a tick once downloaded. */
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
    <a className="rib rib-kraken" data-state={state} href={RESUME_PDF} download={RESUME_FILE} onClick={onClick} aria-label="Download resume (PDF)">
      {/* a tiny Kraken: one bold tentacle wrapped round the resume scroll; sways on hover, hauls it off on click */}
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <g className="kx-all">
          <rect x="9" y="5.5" width="14" height="19" rx="1" className="kx-sheet" />
          <path className="kx-line" d="M11.5 9.5h9M11.5 12.5h6.5" />
          <path className="kx-tick" d="M12 11.6l2.8 2.8 5.4-5.6" />
          <rect x="7.2" y="3.4" width="17.6" height="3.4" rx="1.7" className="kx-rod" />
          <rect x="7.2" y="23.2" width="17.6" height="3.4" rx="1.7" className="kx-rod" />
          <path className="kx-arm-o" d="M27 31C25 25 9 24 8.6 18.2C8.3 14 14.6 13.2 15.8 16.4C16.6 18.6 13.8 19.6 13 18" />
          <path className="kx-arm" d="M27 31C25 25 9 24 8.6 18.2C8.3 14 14.6 13.2 15.8 16.4C16.6 18.6 13.8 19.6 13 18" />
          <circle className="kx-cup" cx="20" cy="24.3" r=".9" /><circle className="kx-cup" cx="14.4" cy="22.6" r=".85" /><circle className="kx-cup" cx="10.4" cy="19.6" r=".75" />
        </g>
      </svg>
      <span className="rib-tip" role="tooltip">{state === "loading" ? "The Kraken fetches it…" : state === "done" ? "Downloaded ✓" : "Download resume"}</span>
    </a>
  );
}
