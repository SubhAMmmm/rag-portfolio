import { useEffect, useRef } from "react";

/* Custom cursor: a tiny ship's helm (blue ring, eight spoke knobs, gold hub).
   It sits exactly on the pointer every frame (no easing, no trail).
   Grows over clickable things, squeezes on press, and gives way to the native I-beam in text fields.
   Only on devices with a real mouse/trackpad. */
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
    const down = () => c.classList.add("down");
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
      <svg className="cur-helm" viewBox="-20 -20 40 40">
        <circle r="11" className="cur-ring" />
        {Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return <circle key={i} cx={Math.cos(a) * 15} cy={Math.sin(a) * 15} r="1.9" className="cur-knob" />; })}
      </svg>
      <span className="cur-dot" />
    </div>
  );
}
