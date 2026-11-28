import React, { createContext, useCallback, useContext, useRef, useState } from "react";

export const reduceMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(""); const [show, setShow] = useState(false); const t = useRef();
  // longer messages stay up longer (2.6 s base + reading time, max 8 s); tap to dismiss
  const toast = useCallback(m => { setMsg(m); setShow(true); clearTimeout(t.current); t.current = setTimeout(() => setShow(false), Math.min(8000, 2600 + String(m).length * 45)); }, []);
  return <ToastCtx.Provider value={toast}>{children}<div className={"toast" + (show ? " show" : "")} role="status" onClick={() => setShow(false)}>{msg}</div></ToastCtx.Provider>;
}

/* One shared bus so the wheel, terminal, palette and easter eggs can trigger each other */
const listeners = {};
export const bus = {
  on(evt, fn) { (listeners[evt] = listeners[evt] || new Set()).add(fn); return () => listeners[evt].delete(fn); },
  emit(evt, data) { (listeners[evt] || []).forEach(fn => fn(data)); }
};

export function scrollToId(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
}

export function confetti() {
  if (reduceMotion) return;
  const cv = document.createElement("canvas"); cv.className = "confetti"; document.body.appendChild(cv);
  const c = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cs = getComputedStyle(document.documentElement);
  const cols = ["--gold", "--sea", "--ink"].map(v => cs.getPropertyValue(v).trim());
  const ps = Array.from({ length: 170 }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 140, y: innerHeight * .45, vx: (Math.random() - .5) * 15, vy: -Math.random() * 15 - 4, r: Math.random() * 6 + 3, a: Math.random() * 6.28, va: (Math.random() - .5) * .4, col: cols[Math.floor(Math.random() * 3)], round: Math.random() < .5 }));
  const t0 = performance.now();
  const f = now => {
    const el = now - t0; c.clearRect(0, 0, innerWidth, innerHeight);
    ps.forEach(p => { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.globalAlpha = Math.max(0, 1 - el / 2300); c.fillStyle = p.col; if (p.round) { c.beginPath(); c.arc(0, 0, p.r / 2, 0, 6.28); c.fill(); } else c.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); c.restore(); });
    if (el < 2300) requestAnimationFrame(f); else cv.remove();
  };
  requestAnimationFrame(f);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
