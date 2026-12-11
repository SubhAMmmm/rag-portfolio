import { useEffect, useRef } from "react";
import { toCss } from "../lib/fit.js";

/* Custom cursor: a pirate cutlass. The blade tip is the hotspot and points up-left like a normal arrow.
   - follows the pointer exactly every frame (no easing, no trail)
   - over clickable things it grows and a gleam runs down the blade; a click slashes and pops gold doubloons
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
    // (the pointer is in screen px, the cursor placed in the page's own: they differ while the page is zoomed to fit, fit.js)
    const paint = () => { raf = 0; c.style.transform = `translate3d(${toCss(x)}px,${toCss(y)}px,0)`; };
    const move = e => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(paint); c.classList.add("on"); };
    const over = e => {
      const t = e.target instanceof Element ? e.target : null;
      const text = !!(t && t.closest(TEXT));
      c.classList.toggle("text", text);
      c.classList.toggle("hover", !text && !!(t && t.closest(CLICKABLE)));
    };
    // click: a ring + gold doubloons flying out from the click point (removed when the ring's animation ends)
    const burst = (bx, by, gold) => {
      const b = document.createElement("div");
      b.className = "cur-burst" + (gold ? " gold" : "");
      b.style.left = toCss(bx) + "px"; b.style.top = toCss(by) + "px";
      b.innerHTML = "<i class='cur-wave'></i>" + Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + Math.random() * .4, d = 22 + Math.random() * 18;
        return `<i class='cur-coin' style='--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d + 12).toFixed(1)}px'></i>`;
      }).join("");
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
      {/* tip at (2,2) = the hotspot */}
      <svg className="cur-sword" viewBox="0 0 40 40" width="30" height="30">
        <path className="cur-blade" d="M2,2 C10,6 20,14 25,22 L22,25 C15,19 7,10 2,2 Z" />
        <path className="cur-gleam" d="M5,5 C11,9 17,14 21,19" />
        <path className="cur-guard" d="M20,27 C22,21 27,19 31,21" />
        <path className="cur-grip" d="M24,24 L33,33" />
        <circle className="cur-pommel" cx="34.5" cy="34.5" r="3" />
      </svg>
    </div>
  );
}
