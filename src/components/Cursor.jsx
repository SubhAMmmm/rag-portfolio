import { useEffect, useRef } from "react";

/* Custom cursor: a tiny colour-inverting dot inside a slim gradient ring, both exactly on the pointer (no trail).
   Over a button or link the ring jumps off the pointer and wraps the element ("magnetic" outline).
   Gives way to the native I-beam in text fields; only on devices with a real mouse/trackpad. */
const CLICKABLE = "a,button,[role=button],[role=tab],summary,label,select,.knob-g,[data-cursor=hover]";
const TEXT = "input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable=true]";
const RING = 22, PAD = 5;

export default function Cursor() {
  const dotRef = useRef(null), ringRef = useRef(null);
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const dot = dotRef.current, ring = ringRef.current, root = document.documentElement;
    root.classList.add("has-cursor");
    let x = -100, y = -100, raf = 0, target = null, morphT = 0;

    const radiusOf = (el, w, h) => {
      const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      return Math.min(r + PAD, Math.min(w, h) / 2);
    };
    const paint = () => {
      raf = 0;
      dot.style.transform = `translate3d(${x}px,${y}px,0)`;
      if (target && target.isConnected) {
        const b = target.getBoundingClientRect();
        const w = b.width + PAD * 2, h = b.height + PAD * 2;
        ring.style.width = w + "px"; ring.style.height = h + "px";
        ring.style.borderRadius = radiusOf(target, w, h) + "px";
        ring.style.transform = `translate3d(${b.left - PAD}px,${b.top - PAD}px,0)`;
      } else {
        ring.style.width = ring.style.height = RING + "px";
        ring.style.borderRadius = "50%";
        ring.style.transform = `translate3d(${x - RING / 2}px,${y - RING / 2}px,0)`;
      }
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(paint); };
    // the ring animates only while switching between "on the pointer" and "wrapping an element"
    const morph = () => { ring.classList.add("morph"); clearTimeout(morphT); morphT = setTimeout(() => ring.classList.remove("morph"), 260); };

    const move = e => { x = e.clientX; y = e.clientY; dot.classList.add("on"); ring.classList.add("on"); queue(); };
    const over = e => {
      const t = e.target instanceof Element ? e.target : null;
      const text = !!(t && t.closest(TEXT));
      dot.classList.toggle("text", text); ring.classList.toggle("text", text);
      let hit = !text && t ? t.closest(CLICKABLE) : null;
      if (hit) { const b = hit.getBoundingClientRect(); if (b.width > 420 || b.height > 180 || hit instanceof SVGElement) hit = null; }   // big cards and wheel parts: ring stays on the pointer and grows
      const big = !text && !hit && !!(t && t.closest(CLICKABLE));
      ring.classList.toggle("grow", big); dot.classList.toggle("hover", !!hit || big);
      if (hit !== target) { target = hit; ring.classList.toggle("wrap", !!hit); morph(); queue(); }
    };
    const down = () => { ring.classList.add("down"); dot.classList.add("down"); };
    const up = () => { ring.classList.remove("down"); dot.classList.remove("down"); };
    const leave = e => { if (!e.relatedTarget) { dot.classList.remove("on"); ring.classList.remove("on"); } };
    const scroll = () => { if (target) queue(); };
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerover", over, { passive: true });
    addEventListener("pointerdown", down, { passive: true });
    addEventListener("pointerup", up, { passive: true });
    addEventListener("scroll", scroll, { passive: true, capture: true });
    document.addEventListener("pointerout", leave);
    return () => {
      root.classList.remove("has-cursor"); cancelAnimationFrame(raf); clearTimeout(morphT);
      removeEventListener("pointermove", move); removeEventListener("pointerover", over);
      removeEventListener("pointerdown", down); removeEventListener("pointerup", up);
      removeEventListener("scroll", scroll, { capture: true });
      document.removeEventListener("pointerout", leave);
    };
  }, []);

  return (
    <>
      <i className="cur-ring" ref={ringRef} aria-hidden="true" />
      <i className="cur-dot" ref={dotRef} aria-hidden="true" />
    </>
  );
}
