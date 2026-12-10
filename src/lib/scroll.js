import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

/* One Lenis instance drives the page scroll: the wheel / trackpad glides (an eased lerp toward the target every frame,
   at the display's own refresh rate), and everything that reacts to scroll (nav pill, progress bars, active section)
   is fed from that same frame, so it all moves in step instead of chasing native scroll events.
   Touch keeps the phone's native momentum scrolling (syncTouch off): iOS's own scroll is smoother than any emulation.
   With reduced motion there is no Lenis at all and the helpers below fall back to plain jumps. */
const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const lenis = typeof window === "undefined" || reduce ? null : new Lenis({
  autoRaf: false,           // driven by GSAP's ticker below
  lerp: 0.085,              // lower = slower, silkier glide (Lenis default is 0.1)
  wheelMultiplier: 0.95,
  smoothWheel: true,
  syncTouch: false,
  anchors: true,            // plain <a href="#id"> links glide too (respects scroll-padding-top for the sticky nav)
  allowNestedScroll: true,  // the chat thread, terminal, etc. keep their own wheel scrolling
});

// Lenis runs on GSAP's ticker, so the scroll position and every GSAP animation (navbar pill, scroll reveals) are
// computed in the same frame; ScrollTrigger reads Lenis's position, so triggers fire exactly where the page is
// Order inside each frame matters for smoothness: Lenis moves the page FIRST (prioritised on the ticker), while the
// layout from the last frame is still clean; then ScrollTrigger reads the position straight from Lenis (no DOM read);
// then GSAP writes that frame's animation styles. Writing styles before the scroll, or reading the scroll back from
// the page after them, forced the browser to lay the page out again mid-frame, hundreds of times per scroll.
if (lenis) {
  const tick = time => lenis.raf(time * 1000);
  gsap.ticker.add(tick, false, true);
  gsap.ticker.lagSmoothing(0);   // no catch-up jumps after a slow frame: the scroll just continues
  ScrollTrigger.scrollerProxy(document.documentElement, {
    scrollTop(v) { if (arguments.length) lenis.scrollTo(v, { immediate: true }); return lenis.scroll; },
    getBoundingClientRect() { return { top: 0, left: 0, width: innerWidth, height: innerHeight }; },
  });
  ScrollTrigger.defaults({ scroller: document.documentElement });
  lenis.on("scroll", ScrollTrigger.update);
  if (import.meta.hot) import.meta.hot.dispose(() => { gsap.ticker.remove(tick); lenis.destroy(); });
}

// a slow, soft ease-out for jumps to a section (easeOutQuint)
const ease = t => 1 - Math.pow(1 - t, 5);

/** Smoothly scroll the page to an element. block: "start" (under the sticky nav), "center" or "end". */
export function glideTo(el, { block = "start", duration } = {}) {
  if (!el) return;
  if (!lenis) { el.scrollIntoView({ behavior: "auto", block }); return; }
  const r = el.getBoundingClientRect();
  // "center" / "end" are plain numbers (Lenis would otherwise also subtract the nav's scroll-padding)
  const y = lenis.animatedScroll;
  const target = block === "center" ? y + r.top - (innerHeight - r.height) / 2 : block === "end" ? y + r.bottom - innerHeight + 16 : el;
  const dist = Math.abs(typeof target === "number" ? target - y : r.top);
  lenis.scrollTo(target, { duration: duration ?? Math.min(1.8, 0.9 + dist / 4000), easing: ease });
}

/** Pause / resume page scrolling (modals). */
export const lockScroll = () => lenis && lenis.stop();
export const unlockScroll = () => lenis && lenis.start();
