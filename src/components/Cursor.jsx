import { useEffect, useRef } from "react";

/* Custom cursor: a tiny Docker whale. Its nose is the hotspot, so it points like a normal arrow.
   - follows the pointer exactly every frame (no easing, no trail)
   - swims gently in place; over clickable things it blows a water spout and its containers turn gold
   - on click it squishes and lets out a burst of bubbles at the click point
   - gives way to the native I-beam in text fields; only on devices with a real mouse/trackpad */
const CLICKABLE = "a,button,[role=button],[role=tab],summary,label,select,.knob-g,.spoke,.hub-g,[data-cursor=hover]";
const TEXT = "input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable=true]";
const BOXES = [[-24, -9], [-15, -9], [-6, -9], [3, -9], [-15, -18], [-6, -18], [-6, -27]];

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
    const bubbles = (bx, by) => {
      for (let i = 0; i < 6; i++) {
        const b = document.createElement("i");
        b.className = "cur-bubble";
        const s = 4 + Math.random() * 6;
        b.style.cssText = `left:${bx}px;top:${by}px;width:${s}px;height:${s}px;--dx:${(Math.random() - .5) * 46}px;--dy:${-22 - Math.random() * 38}px;animation-delay:${i * 25}ms`;
        document.body.appendChild(b);
        b.addEventListener("animationend", () => b.remove(), { once: true });
      }
    };
    const down = e => { c.classList.add("down"); if (!c.classList.contains("text")) bubbles(e.clientX, e.clientY); };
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
      {/* drawn with the nose at (0,0) = the hotspot; body trails down-right like an arrow */}
      <svg className="cur-whale" viewBox="-4 -36 74 64" width="44" height="38">
        <g className="cur-swim">
          <g transform="translate(30 0)">
            <g className="cur-spout">
              <path d="M-2,-30 C-4,-40 -10,-44 -16,-44 M-2,-30 C-1,-41 4,-46 10,-46 M-2,-30 C-2,-38 -2,-44 -2,-50" />
            </g>
            {BOXES.map(([bx, by], i) => <rect key={i} x={bx} y={by} width="8" height="7" rx="1.2" className="cur-box" style={{ transitionDelay: `${i * 30}ms` }} />)}
            <path d="M-30,0 H22 C24,-3 27,-6 31,-5 C33,-4.5 34,-3 33,-1 C31,0.5 28,0.5 26,0.3 C22,12 10,19 -6,19 C-20,19 -28,11 -30,0 Z" className="cur-body" />
            <circle cx="-19" cy="6" r="2" className="cur-eye" />
            <path d="M-26,11 C-20,15 -12,16 -4,15" className="cur-belly" />
          </g>
        </g>
      </svg>
    </div>
  );
}
