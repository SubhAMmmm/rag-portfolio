import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import Lenis from "lenis";
import { toScreen } from "./fit.js";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

/* Scrolling: Lenis. Wherever the browser draws at full speed (desktop, iPad, phone) the page's real scroll is eased
   by Lenis, slow and soft, under the wheel, the trackpad and the finger alike. Held back to 30fps (Low Power Mode, a
   battery saver), the browser's own scrolling, which never drops frames. ScrollTrigger runs the reveals and the map's
   trail either way. scrollState says whether the page is moving and how fast, for the bits that hold still during a
   scroll. */
const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const scrollState = { scrolling: false, velocity: 0 };   // velocity: px per 60fps frame, + is down
let lenis = null;                                                // the Lenis running the page, while it runs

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
  const root = document.documentElement, body = document.body;

  let lastY = window.scrollY, lastT = performance.now(), idle = 0;
  const moving = v => {
    if (Math.abs(v) < .05 && !scrollState.scrolling) return;
    scrollState.velocity = v;
    if (!scrollState.scrolling) { scrollState.scrolling = true; syncLoops(); }
    clearTimeout(idle);
    idle = setTimeout(() => { scrollState.scrolling = false; scrollState.velocity = 0; syncLoops(); }, 160);
  };
  // Lenis moves the real scroll, so the page's scroll events tell how it moves, with Lenis or without
  const onScroll = () => {
    const now = performance.now(), y = window.scrollY, v = (y - lastY) / Math.max(1, now - lastT) * (1000 / 60);
    lastY = y; lastT = now;
    moving(v || .1);
  };
  addEventListener("scroll", onScroll, { passive: true });

  /* Lenis. It only looks smooth while the browser draws every frame: Safari draws pages at 30 frames a second in
     macOS Low Power Mode (and Chrome on a phone in battery saver), and then any script-driven scroll moves in 30fps
     steps, which on the detailed map read as flicker. The browser's own scrolling isn't held back like that. So
     Lenis only runs while the browser draws at full speed: a few frames are timed every few seconds and the page
     switches between Lenis and native scrolling, only while it stands still, so the switch never shows. */
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const raf = time => { if (lenis) lenis.raf(time * 1000); };
  const lenisOn = () => {
    if (lenis) return;
    lenis = new Lenis({
      // a mouse or trackpad: slow and soft (lerp per 60fps frame); under a finger a little quicker, so the page
      // still feels held by the finger, and it carries on after a flick
      lerp: .065, smoothWheel: true,
      syncTouch: !fine, syncTouchLerp: .08,
      // a scrolling box inside the page (the toolbox log, a chat thread, a card) scrolls itself, natively
      allowNestedScroll: true,
      autoRaf: false, stopInertiaOnNavigate: true
    });
    /* under a mouse or trackpad the page is moved by whole px. Lenis eases by fractions of a px, and at a fraction the
       browser puts each layer of the page on the screen's pixel grid its own way: on a 1.25x Windows screen, with the
       page zoomed to fit (fit.js), the toolbox's paper landed a pixel apart from the page around it from one frame to
       the next, and shook against it all through a scroll (the flicker on a PC). Steps of a
       device px (0.8px there) still shook; whole px held still. Lenis still eases by its own exact position; only where
       it puts the page is rounded. (Under a finger the page goes where the finger has it, as before.) */
    if (fine) { const set = lenis.setScroll.bind(lenis); lenis.setScroll = s => set(Math.round(s)); }
    lenis.on("scroll", ScrollTrigger.update);
    if (locked()) lenis.stop();
    gsap.ticker.add(raf);
  };
  const lenisOff = () => {
    if (!lenis) return;
    gsap.ticker.remove(raf);
    lenis.destroy(); lenis = null;
  };
  /* a tap is a tap. Under a finger Lenis takes the touchend's last little move as a flick and cancels the touchend,
     and a cancelled touchend gets no click. iOS reports every pixel a resting finger wobbles as a touchmove (Android
     Chrome holds them back until the finger has moved ~15px), so on an iPhone a slightly unsteady tap on a link or a
     button was swallowed and had to be tapped again. A touch that ends within a few px of where it began is left to
     the browser: marked before Lenis sees it (document, capture phase; Lenis listens on window). */
  if (!fine) {
    let sx = 0, sy = 0;
    document.addEventListener("touchstart", e => { const t = e.touches[0]; if (t) { sx = t.clientX; sy = t.clientY; } }, { capture: true, passive: true });
    document.addEventListener("touchend", e => {
      const t = e.changedTouches[0];
      if (t && Math.hypot(t.clientX - sx, t.clientY - sy) < 10) e.lenisStopPropagation = true;
    }, { capture: true, passive: true });
  }
  gsap.ticker.lagSmoothing(0);
  // an open dialog holds the page still (overflow: hidden on <html>): Lenis stops with it, else it would scroll the
  // page behind the dialog
  const locked = () => root.style.overflow === "hidden" || body.style.overflow === "hidden";
  const mo = new MutationObserver(() => { if (lenis) { if (locked()) lenis.stop(); else lenis.start(); } });
  mo.observe(root, { attributes: true, attributeFilter: ["style"] });
  mo.observe(body, { attributes: true, attributeFilter: ["style"] });

  // on a touch screen, typing in a field hands the page back to the browser's own scrolling, so the on-screen keyboard
  // can push the field into view the way it always does
  const TEXT = "input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable=true]";
  const typing = () => { const a = document.activeElement; return !fine && !!a && !!a.matches && a.matches(TEXT); };
  if (!reduce) {
    // time 16 frames: at full speed some come ~16ms (or ~8ms) apart; held back to 30fps, none comes under ~33ms
    const sample = () => new Promise(done => {
      const gaps = []; let last = 0, over = false;
      const finish = () => {
        if (over) return; over = true; clearTimeout(timer);
        if (gaps.length < 12) return done(null);                  // hidden or covered window: no verdict
        const quick = gaps.filter(g => g < 25).length;
        done(quick >= 3 ? "fast" : quick === 0 ? "slow" : null);
      };
      const timer = setTimeout(finish, 2000);
      const step = t => { if (over) return; if (last) gaps.push(t - last); last = t; if (gaps.length < 16) requestAnimationFrame(step); else finish(); };
      requestAnimationFrame(step);
    });
    let want = null, prev = null, busy = false;
    const apply = () => {
      const on = want === "fast" && !typing();
      if (!want || on === !!lenis) return;
      // switch only while the page stands still (no scroll, no Lenis ease, no open dialog): it never jumps under the reader
      if (scrollState.scrolling || (lenis && lenis.isScrolling) || gsap.isTweening(window) || locked()) { setTimeout(apply, 400); return; }
      if (on) lenisOn(); else lenisOff();
    };
    document.addEventListener("focusin", apply);
    document.addEventListener("focusout", () => setTimeout(apply, 350));
    const check = async () => {
      if (busy || document.hidden) return;
      busy = true; const v = await sample(); busy = false;
      if (!v) return;
      // the first verdict decides; after that a switch needs two in a row, so one busy moment can't flip it
      if (want === null || v === prev) want = v;
      prev = v;
      apply();
    };
    check();
    const every = setInterval(check, 4000);
    const onVis = () => { if (!document.hidden) check(); };
    document.addEventListener("visibilitychange", onVis);
    if (import.meta.hot) import.meta.hot.dispose(() => { clearInterval(every); document.removeEventListener("visibilitychange", onVis); mo.disconnect(); lenisOff(); });
    if (import.meta.env.DEV) window.__scrollMode = m => { want = m === "smooth" ? "fast" : "slow"; prev = want; apply(); };
  }

  // in-page links (<a href="#id">) glide like the nav does
  const onClick = e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    const id = decodeURIComponent(a.getAttribute("href").slice(1)), el = id ? document.getElementById(id) : null;
    if (id && !el) return;
    e.preventDefault();
    if (el) glideTo(el); else glideToY(0);
    history.replaceState(null, "", id ? "#" + id : location.pathname + location.search);
  };
  document.addEventListener("click", onClick);

  if (import.meta.hot) import.meta.hot.dispose(() => { removeEventListener("scroll", onScroll); document.removeEventListener("click", onClick); clearTimeout(idle); });
}

function glideToY(to) {
  const y = window.scrollY;
  // (the page's scrollHeight is in the scroll's own px even while it is zoomed to fit, fit.js: Chrome, measured)
  to = Math.max(0, Math.min(to, document.documentElement.scrollHeight - innerHeight));
  if (reduce) { window.scrollTo(0, to); return; }
  // with Lenis, Lenis eases there (any wheel, key or finger takes over)
  if (lenis && !lenis.isStopped) {
    lenis.scrollTo(to, { duration: Math.min(1.4, .7 + Math.abs(to - y) / 5000), easing: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 });
    return;
  }
  // otherwise the browser's own smooth scroll: it runs off the page's thread, so it keeps the full frame rate even
  // when the page itself is held to 30fps (Low Power Mode)
  window.scrollTo({ top: to, behavior: "smooth" });
}

/** Smoothly scroll the page to an element. block: "start" (under the nav), "center" or "end". */
export function glideTo(el, { block = "start" } = {}) {
  if (!el) return;
  const pad = toScreen(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
  const r = el.getBoundingClientRect(), y = window.scrollY;
  glideToY(block === "center" ? y + r.top - (innerHeight - r.height) / 2 : block === "end" ? y + r.bottom - innerHeight + 16 : y + r.top - pad);
}
