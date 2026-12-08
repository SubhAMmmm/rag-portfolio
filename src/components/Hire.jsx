import React, { useEffect, useRef, useState } from "react";
import { bus, copyText, reduceMotion } from "../lib/ui.jsx";
import { blip } from "../lib/sound.js";
import { EMAIL } from "../lib/data.js";

/* "hire": pirate crews signed Articles of Agreement before they sailed. A parchment unrolls, the articles ink in,
   Subham's signature writes itself, the visitor signs (or lets the quill do it), and a wax seal stamps it,
   with a shower of gold doubloons. Then the signed articles can go out by bottle (email). */
// loosely after real 1720s pirate articles (a vote for every hand, candles out at eight, no fighting aboard, Sundays off)
const ARTICLES = [
  ["The code of this crew", [
    ["I", "Every hand has a vote, and every idea gets a fair hearing at the mast."],
    ["II", "Candles out at eight. Nothing that can wait till morning shall wake the crew at midnight."],
    ["III", "Quarrels are settled ashore over a cup of chai, never aboard with raised voices."],
    ["IV", "The galley shall never run out of coffee, biscuits, or good humour."],
    ["V", "Whoever first spots land picks first from the treasure, or the last samosa."],
    ["VI", "Sundays belong to the sea, the sun, and the hammock."]
  ]]
];
const INK = "#2A1A0A";

export default function Hire() {
  const [open, setOpen] = useState(false);
  const [ship, setShip] = useState("");
  const [signed, setSigned] = useState(false);
  const [sealed, setSealed] = useState(false);
  const [shake, setShake] = useState(false);
  const [note, setNote] = useState("");
  const cvRef = useRef(null), boxRef = useRef(null), sealRef = useRef(null), ret = useRef(null), quill = useRef(0);

  useEffect(() => bus.on("hire", () => { ret.current = document.activeElement; setShip(""); setSigned(false); setSealed(false); setNote(""); setOpen(true); }), []);
  const close = () => { cancelAnimationFrame(quill.current); setOpen(false); ret.current?.focus?.({ preventScroll: true }); };
  useEffect(() => {
    if (!open) return;
    const esc = e => { if (e.key === "Escape") close(); };
    addEventListener("keydown", esc);
    if (!reduceMotion) { blip(180, .03, .25); setTimeout(() => blip(140, .025, .3), 160); }
    return () => removeEventListener("keydown", esc);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // the signature pad: sized from its layout box (not getBoundingClientRect, which is scaled while the scroll drops in)
  const pad = () => {
    const cv = cvRef.current, w = cv.offsetWidth, h = cv.offsetHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.lineCap = c.lineJoin = "round"; c.strokeStyle = INK; c.lineWidth = 2.4;
    return { c, w, h };
  };

  const draw = useRef({ on: false, x: 0, y: 0, len: 0 });
  const pt = e => { const cv = cvRef.current, r = cv.getBoundingClientRect(), k = cv.offsetWidth / (r.width || 1); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  const down = e => { if (sealed) return; cancelAnimationFrame(quill.current); e.currentTarget.setPointerCapture(e.pointerId); pad(); const [x, y] = pt(e); draw.current = { ...draw.current, on: true, x, y }; };
  const move = e => {
    const d = draw.current; if (!d.on) return;
    const [x, y] = pt(e), { c } = pad();
    c.beginPath(); c.moveTo(d.x, d.y); c.quadraticCurveTo(d.x, d.y, (d.x + x) / 2, (d.y + y) / 2); c.lineTo(x, y); c.stroke();
    d.len += Math.hypot(x - d.x, y - d.y); d.x = x; d.y = y;
    if (d.len > 40 && !signed) setSigned(true);
    if (Math.random() < .12) blip(3200 + Math.random() * 800, .004, .03);   // scratch of the nib
  };
  const up = () => { draw.current.on = false; };
  const clearSig = () => { const { c, w, h } = pad(); c.clearRect(0, 0, w, h); draw.current.len = 0; setSigned(false); };

  // "let the quill sign": writes "The Captain" left to right in a brush hand
  const autoSign = () => {
    clearSig();
    const { c, w, h } = pad();
    const text = ship.trim() ? "Capt. of " + ship.trim().slice(0, 18) : "The Captain";
    const font = `${Math.min(34, h * .62)}px "Caveat Brush", cursive`;
    const paint = p => {
      c.save(); c.clearRect(0, 0, w, h); c.beginPath(); c.rect(0, 0, 14 + (w - 14) * p, h); c.clip();
      c.font = font; c.fillStyle = INK; c.textBaseline = "middle"; c.fillText(text, 14, h * .55, w - 24); c.restore();
    };
    if (reduceMotion) { paint(1); setSigned(true); return; }
    const t0 = performance.now(), dur = 900;
    const f = now => { const p = Math.min(1, (now - t0) / dur); paint(p); if (Math.random() < .3) blip(3000 + Math.random() * 900, .004, .03); if (p < 1) quill.current = requestAnimationFrame(f); else setSigned(true); };
    quill.current = requestAnimationFrame(f);
  };

  const seal = async () => {
    if (!signed || sealed) return;
    setSealed(true);
    bus.emit("wheel:spin");
    const copied = await copyText(EMAIL);
    if (!reduceMotion) {
      setTimeout(() => { blip(70, .09, .45); blip(140, .05, .2); setShake(true); setTimeout(() => setShake(false), 500); const r = sealRef.current?.getBoundingClientRect(); if (r) doubloons(r.left + r.width / 2, r.top + r.height / 2); }, 330);
    }
    setTimeout(() => setNote(copied ? `Welcome aboard! My email is on your clipboard: ${EMAIL}` : `Welcome aboard! Reach me at ${EMAIL}`), reduceMotion ? 0 : 700);
  };

  // once sealed, roll the paper down so the welcome note and the send buttons are in view
  const innerRef = useRef(null);
  useEffect(() => { if (note && innerRef.current) innerRef.current.scrollTo({ top: innerRef.current.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" }); }, [note]);

  if (!open) return null;
  const name = ship.trim() || "your ship";
  const mail = `mailto:${EMAIL}?subject=${encodeURIComponent(`Articles signed: ${ship.trim() || "our ship"} wants Subham aboard`)}&body=${encodeURIComponent(`Ahoy Subham,\n\nThe articles are signed and sealed. ${ship.trim() || "We"} would like you aboard as our DevOps / Platform Engineer.\n\nWhen can we talk?\n`)}`;
  return (
    <div className="hr-back" onClick={e => e.target === e.currentTarget && close()}>
      <div className={"hr-shaker" + (shake ? " shake" : "")}><div className={"hr-scroll" + (sealed ? " sealed" : "")} role="dialog" aria-modal="true" aria-label="Articles of Agreement: hire Subham" ref={boxRef}>
        <span className="hr-rod" aria-hidden="true" />
        <div className="hr-paper"><div className="hr-inner" ref={innerRef}>
          <button className="hr-x" type="button" onClick={close} aria-label="Close">×</button>
          <p className="hr-kicker">⚓ Articles of Agreement ⚓</p>
          <h2 className="hr-title">Wanted aboard: <b>Subham Sahu</b></h2>
          <p className="hr-between">
            Between the good ship{" "}
            <input className="hr-ship" value={ship} onChange={e => setShip(e.target.value)} placeholder="your company" aria-label="Your company (the ship)" maxLength={40} disabled={sealed} size={Math.max(12, ship.length + 1)} />
            {" "}and its new DevOps &amp; Platform Engineer, these articles are agreed:
          </p>
          {ARTICLES.map(([who, list], g) => (
            <div className="hr-group" key={who}>
              <p className="hr-who" style={{ "--i": g ? 4 : 0 }}>{who}</p>
              <ol className="hr-arts">
                {list.map(([n, t], j) => <li key={n} style={{ "--i": g * 5 + j + 1 }}><b>{n}.</b> {t}</li>)}
              </ol>
            </div>
          ))}
          <div className="hr-sigs">
            <div className="hr-sig">
              <span className="hr-hand hr-mine" aria-hidden="true">Subham Sahu</span>
              <small>Engineer</small>
            </div>
            <div className="hr-slot" aria-hidden="true">
              <span ref={sealRef} className={"hr-wax" + (sealed ? " on" : "")} aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M20 9v20M14 13h12M11 22c1.5 5 5 7.5 9 7.5s7.5-2.5 9-7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /><circle cx="20" cy="8" r="2.4" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg></span>
              {!sealed && <span className="hr-slot-tag">seal</span>}
            </div>
            <div className="hr-sig">
              <canvas ref={cvRef} className={"hr-pad" + (signed ? " inked" : "")} aria-label="Signature pad: sign with your mouse or finger"
                onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
              {!signed && <span className="hr-hint" aria-hidden="true">sign here ✍</span>}
              <small>Captain, {name}</small>
            </div>
          </div>
          <p className="hr-note" role="status">{note}</p>
          <div className="hr-actions">
            {!sealed ? <>
              <button type="button" className="hr-btn hr-ghost" onClick={signed ? clearSig : autoSign}>{signed ? "Clear signature" : "Let the quill sign"}</button>
              <button type="button" className="hr-btn hr-seal" onClick={seal} disabled={!signed}>{signed ? "Seal the deal" : "Sign to seal"}</button>
            </> : <>
              <button type="button" className="hr-btn hr-ghost" onClick={async () => setNote((await copyText(EMAIL)) ? "Copied: " + EMAIL : EMAIL)}>Copy email</button>
              <a className="hr-btn hr-seal" href={mail} onClick={() => blip(660, .03, .2)}>Send it by bottle ✉</a>
            </>}
          </div>
        </div></div>
        <span className="hr-rod b" aria-hidden="true" />
      </div></div>
    </div>
  );
}

/* gold doubloons burst out of the wax seal, spin (squash to an edge and back) and fall with gravity */
function doubloons(ox, oy) {
  const cv = document.createElement("canvas"); cv.className = "confetti"; cv.style.zIndex = 90; document.body.appendChild(cv);
  const c = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cs = Array.from({ length: 70 }, () => { const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 7 + Math.random() * 11; return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 6 + Math.random() * 6, s: Math.random() * 6.28, vs: .15 + Math.random() * .3, rot: Math.random() * 6.28 }; });
  const t0 = performance.now(); let clinks = 0;
  const f = now => {
    const el = now - t0; c.clearRect(0, 0, innerWidth, innerHeight);
    c.globalAlpha = Math.max(0, Math.min(1, (2600 - el) / 600));
    for (const p of cs) {
      p.vy += .42; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.s += p.vs;
      const sx = Math.abs(Math.cos(p.s));
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(Math.max(.12, sx), 1);
      const g = c.createRadialGradient(-p.r * .35, -p.r * .35, 1, 0, 0, p.r);
      g.addColorStop(0, "#FFF0A8"); g.addColorStop(.45, "#F2C14E"); g.addColorStop(1, "#A8741A");
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, p.r, 0, 6.28); c.fill();
      c.lineWidth = 1.4; c.strokeStyle = "#7A4F0E"; c.stroke();
      c.beginPath(); c.arc(0, 0, p.r * .62, 0, 6.28); c.strokeStyle = "rgba(122,79,14,.55)"; c.stroke();
      c.restore();
    }
    if (clinks < 9 && el > clinks * 110) { clinks++; blip(2400 + Math.random() * 1400, .012, .12); }
    if (el < 2600) requestAnimationFrame(f); else cv.remove();
  };
  requestAnimationFrame(f);
}
