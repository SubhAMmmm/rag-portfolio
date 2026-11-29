import { useEffect, useRef } from "react";

/* Custom cursor: a glossy gradient arrow. Its tip is the hotspot.
   - follows the pointer exactly every frame (no easing, no trail)
   - over clickable things it turns gold, tilts a little and shows a pulsing ring at the tip
   - on click it presses in and a ripple spreads from the click point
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
    const move = e => {
      x = e.clientX; y = e.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
      c.classList.add("on");
    };
    const over = e => {
      const t = e.target instanceof Element ? e.target : null;
      const text = !!(t && t.closest(TEXT));
      c.classList.toggle("text", text);
      c.classList.toggle("hover", !text && !!(t && t.closest(CLICKABLE)));
    };
    const ripple = (rx, ry, gold) => {
      const r = document.createElement("i");
      r.className = "cur-ripple" + (gold ? " gold" : "");
      r.style.left = rx + "px"; r.style.top = ry + "px";
      document.body.appendChild(r);
      r.addEventListener("animationend", () => r.remove(), { once: true });
    };
    const down = e => { c.classList.add("down"); if (!c.classList.contains("text")) ripple(e.clientX, e.clientY, c.classList.contains("hover")); };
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
      <i className="cur-ring" />
      {/* the arrow's tip is at (0,0) = the hotspot */}
      <svg className="cur-arrow" viewBox="-2 -2 24 30" width="24" height="30">
        <defs>
          <linearGradient id="cur-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="cur-s0" /><stop offset="1" className="cur-s1" />
          </linearGradient>
        </defs>
        <path d="M0 0 L0 21.5 L5.6 16.4 L9.6 25.2 L13.4 23.5 L9.5 14.9 L17 14.9 Z" className="cur-shape" />
        <path d="M2.2 4.6 L2.2 15.5 L5.2 12.8" className="cur-shine" />
      </svg>
    </div>
  );
}
