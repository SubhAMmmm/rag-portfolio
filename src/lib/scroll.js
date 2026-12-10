import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

/* GSAP runs all the scrolling: a Lenis-style smooth wheel on its ticker (below), ScrollTrigger for the reveals and
   the map's trail, ScrollTo for the glides to a section. Touch keeps the phone's own momentum scrolling.
   scrollState says whether the page is moving and how fast, for the bits that hold still during a scroll. */
const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const scrollState = { scrolling: false, velocity: 0 };   // velocity: px per 60fps frame, + is down

/* Looping decorations drawn inside SVGs (the map's river, flags, boat and "!" bubbles, the hero wheel's swell and
   cubes, the margin drawings) hold still while the page scrolls: each of their frames repaints its whole drawing,
   which steals frames from the scroll. They are paused here, animation by animation, and NOT with a class on <html>:
   in Safari flipping such a class restyled and repainted the whole page, a 35-45ms frame at the very start of every
   scroll (the jump-then-freeze judder). Pausing the animations directly costs nothing.
   A CSS animation that script has paused or played stops listening to animation-play-state, so the same place also
   keeps those loops paused while their section is off screen ([data-off], set in App). */
const owned = new WeakSet();
const holdsOnScroll = t => (t instanceof SVGElement && t.ownerSVGElement) || !!t.closest(".tmap");
export function syncLoops() {
  if (typeof document === "undefined" || !document.getAnimations) return;
  for (const a of document.getAnimations()) {
    const fx = a.effect, t = fx && fx.target;
    if (!t || !t.closest || !t.closest("main") || fx.getTiming().iterations !== Infinity) continue;
    const off = !!t.closest("[data-off]"), run = !off && !(scrollState.scrolling && holdsOnScroll(t));
    if (!run && a.playState === "running") {
      if (off && !owned.has(a)) continue;           // CSS already pauses loops it still controls
      a.pause(); owned.add(a);
    } else if (run && a.playState === "paused" && owned.has(a)) a.play();
  }
}

if (typeof window !== "undefined") {
  const root = document.documentElement;
  let lastY = window.scrollY, lastT = performance.now(), idle = 0;
  const onScroll = () => {
    const now = performance.now(), y = window.scrollY;
    scrollState.velocity = (y - lastY) / Math.max(1, now - lastT) * (1000 / 60);
    lastY = y; lastT = now;
    if (!scrollState.scrolling) { scrollState.scrolling = true; syncLoops(); }
    clearTimeout(idle);
    idle = setTimeout(() => { scrollState.scrolling = false; scrollState.velocity = 0; syncLoops(); }, 160);
  };
  addEventListener("scroll", onScroll, { passive: true });

  /* Smooth wheel (Lenis-style), on GSAP's ticker: a wheel / trackpad step moves a target, and every frame the page
     eases a fixed share of the way there (frame-rate independent), so the scroll glides to a soft stop instead of
     jumping in steps. It moves the real page scroll (no transformed wrapper), so the sticky nav, ScrollTrigger and
     everything else see a normal page. Touch, keys, the scroll bar and pinch-zoom stay native, and so does any inner
     box that can still scroll that way (chat thread, terminal, the chest card) and a page locked by a modal. */
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (!reduce && fine) {
    const LERP = 0.085, WHEEL = 0.95;
    let target = 0, cur = 0, last = 0, running = false;
    // land on whole screen pixels, so the glide's last tiny steps don't shimmer between two positions
    const px = v => { const d = devicePixelRatio || 1; return Math.round(v * d) / d; };
    const max = () => root.scrollHeight - innerHeight;
    const stop = () => { running = false; gsap.ticker.remove(tick); };
    function tick(time, dt) {
      // someone else moved the page (keys, scroll bar, a GSAP glide, find-in-page): let them have it
      if (Math.abs(window.scrollY - last) > 2) return stop();
      cur += (target - cur) * (1 - Math.pow(1 - LERP, dt / (1000 / 60)));
      if (Math.abs(target - cur) < 0.4) cur = target;
      const y = px(cur); window.scrollTo(0, y); last = y;
      if (cur === target) stop();
    }
    const canScroll = (el, dy) => {
      for (; el && el !== document.body && el !== root; el = el.parentElement) {
        if (el.scrollHeight <= el.clientHeight) continue;
        const oy = getComputedStyle(el).overflowY;
        if (oy !== "auto" && oy !== "scroll") continue;
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
        if (getComputedStyle(el).overscrollBehaviorY !== "auto") return true;   // contained boxes keep the wheel
      }
      return false;
    };
    const onWheel = e => {
      if (e.ctrlKey || e.defaultPrevented) return;                      // pinch-zoom / someone else's wheel
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
      if (!dy || Math.abs(e.deltaX) > Math.abs(dy)) return;             // sideways swipes stay native
      if (root.style.overflow === "hidden" || document.body.style.overflow === "hidden") return;
      if (canScroll(e.target, dy)) return;
      e.preventDefault();
      if (!running) { cur = last = target = window.scrollY; running = true; gsap.ticker.add(tick, false, true); }
      gsap.killTweensOf(window);                                        // a wheel ends any glide to a section
      target = Math.max(0, Math.min(max(), target + dy * WHEEL));
    };
    addEventListener("wheel", onWheel, { passive: false });
    if (import.meta.hot) import.meta.hot.dispose(() => { removeEventListener("wheel", onWheel); stop(); });
  }

  // in-page links (<a href="#id">) glide like the nav does
  const onClick = e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    const id = decodeURIComponent(a.getAttribute("href").slice(1)), el = id ? document.getElementById(id) : null;
    if (id && !el) return;
    e.preventDefault();
    if (el) glideTo(el); else gsap.to(window, { scrollTo: { y: 0, autoKill: true }, duration: reduce ? 0 : 1, ease: "power4.out", overwrite: true });
    history.replaceState(null, "", id ? "#" + id : location.pathname + location.search);
  };
  document.addEventListener("click", onClick);

  if (import.meta.hot) import.meta.hot.dispose(() => { removeEventListener("scroll", onScroll); document.removeEventListener("click", onClick); clearTimeout(idle); });
}

/** Smoothly scroll the page to an element. block: "start" (under the sticky nav), "center" or "end".
    Any wheel / touch / key scroll by the reader cancels the glide on the spot (autoKill). */
export function glideTo(el, { block = "start", duration } = {}) {
  if (!el) return;
  const root = document.documentElement, r = el.getBoundingClientRect(), y = window.scrollY;
  const pad = parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
  let to = block === "center" ? y + r.top - (innerHeight - r.height) / 2 : block === "end" ? y + r.bottom - innerHeight + 16 : y + r.top - pad;
  to = Math.max(0, Math.min(to, root.scrollHeight - innerHeight));
  if (reduce) { window.scrollTo(0, to); return; }
  const dist = Math.abs(to - y);
  gsap.to(window, { scrollTo: { y: to, autoKill: true }, duration: duration ?? Math.min(1.5, 0.7 + dist / 5000), ease: "power4.out", overwrite: true });
}
