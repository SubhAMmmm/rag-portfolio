import { useEffect, useRef } from "react";

/* Custom cursor: a small rocket. Its nose is the hotspot and points up-left like a normal arrow.
   - follows the pointer exactly every frame (no easing, no trail)
   - the exhaust flickers; over clickable things it boosts and the window glows gold; a click flares it
   - gives way to the native I-beam in text fields; only on devices with a real mouse/trackpad */
const CLICKABLE = "a,button,[role=button],[role=tab],summary,label,select,.knob-g,.spoke,.hub-g,[data-cursor=hover]";
const TEXT = "input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable=true]";

export default function Cursor() {
  const el = useRef(null);
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const c = el.current, root = document.documentElement;
    root.classList.add("has-cursor");
    let x = -100, y = -100, raf = 0;
    const paint = () => { raf = 0; c.style.transform = `translate3d(${x}px,${y}px,0)`; };
    const move = e => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(paint); c.classList.add("on"); };
    const over = e => {
      const t = e.target instanceof Element ? e.target : null;
      const text = !!(t && t.closest(TEXT));
      c.classList.toggle("text", text);
      c.classList.toggle("hover", !text && !!(t && t.closest(CLICKABLE)));
    };
    // click: a shockwave ring + sparks at the click point (removed when their animation ends)
    const burst = (bx, by, gold) => {
      const b = document.createElement("div");
      b.className = "cur-burst" + (gold ? " gold" : "");
      b.style.left = bx + "px"; b.style.top = by + "px";
      b.innerHTML = "<i class='cur-wave'></i>" + Array.from({ length: 8 }, (_, i) => `<i class='cur-spark' style='--a:${i * 45 + 22}deg'></i>`).join("");
      document.body.appendChild(b);
      b.firstChild.addEventListener("animationend", () => b.remove(), { once: true });
      setTimeout(() => b.remove(), 3000);   // safety net
    };
    const down = e => { c.classList.add("down"); if (!c.classList.contains("text")) burst(e.clientX, e.clientY, c.classList.contains("hover")); };
    const up = () => c.classList.remove("down");
    const leave = e => { if (!e.relatedTarget) c.classList.remove("on"); };
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerover", over, { passive: true });
    addEventListener("pointerdown", down, { passive: true });
    addEventListener("pointerup", up, { passive: true });
    document.addEventListener("pointerout", leave);
    return () => {
      root.classList.remove("has-cursor"); cancelAnimationFrame(raf);
      removeEventListener("pointermove", move); removeEventListener("pointerover", over);
      removeEventListener("pointerdown", down); removeEventListener("pointerup", up);
      document.removeEventListener("pointerout", leave);
    };
  }, []);

  return (
    <div className="cur" ref={el} aria-hidden="true">
      {/* drawn pointing up with the nose at (0,0) = the hotspot, then tilted to point up-left */}
      <svg className="cur-rocket" viewBox="-12 -2 24 34" width="19" height="27">
        <defs>
          <linearGradient id="cur-body" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#FFFFFF" /><stop offset="1" stopColor="#CBD5E1" /></linearGradient>
          <linearGradient id="cur-fire" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FDE047" /><stop offset=".55" stopColor="#F97316" /><stop offset="1" stopColor="#EF4444" stopOpacity="0" /></linearGradient>
        </defs>
        <g className="cur-flame"><path d="M-3.2 19.5 Q-2.6 25 0 30 Q2.6 25 3.2 19.5 Z" fill="url(#cur-fire)" /><path d="M-1.4 19.5 Q-1 23 0 25.5 Q1 23 1.4 19.5 Z" fill="#FEF9C3" /></g>
        <path d="M-5 12.5 L-9.5 19 L-9 20.5 L-4.6 18 Z" className="cur-fin" />
        <path d="M5 12.5 L9.5 19 L9 20.5 L4.6 18 Z" className="cur-fin" />
        <path d="M0 0 C4.6 3.6 6 10 5 18.6 L-5 18.6 C-6 10 -4.6 3.6 0 0 Z" className="cur-body" />
        <path d="M0 0 C1.8 1.4 3 2.9 3.7 4.6 L-3.7 4.6 C-3 2.9 -1.8 1.4 0 0 Z" className="cur-nose" />
        <circle cx="0" cy="9.6" r="2.4" className="cur-window" />
        <rect x="-3.4" y="18.4" width="6.8" height="1.8" rx=".6" className="cur-nozzle" />
      </svg>
    </div>
  );
}
