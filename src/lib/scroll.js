import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { toCss, toScreen } from "./fit.js";

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

/* Scrolling. Wherever the browser draws at full speed (desktop, iPad, phone) the page glides: a slow, smooth,
   Lenis-style ease after the real scroll (below). Held back to 30fps (Low Power Mode), the browser's own scrolling,
   which never drops frames. ScrollTrigger runs the reveals
   and the map's trail either way. scrollState says whether the page is moving and how fast, for the bits that hold
   still during a scroll. */
const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const scrollState = { scrolling: false, velocity: 0 };   // velocity: px per 60fps frame, + is down
const glide = { on: false, y: 0 };                                // is the glide on, and where the page is drawn
// whether the page glides right now, and a way to hear when that changes (bits tied to the native scroll need to know)
const glideSubs = new Set();
export const gliding = () => glide.on;
export function onGlide(fn) { glideSubs.add(fn); return () => glideSubs.delete(fn); }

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
  const wrapper = document.getElementById("smooth-wrapper"), content = document.getElementById("smooth-content");

  // every ScrollTrigger reads the scroll through here: where the page is drawn (the glide), else the real scroll
  ScrollTrigger.scrollerProxy(body, {
    scrollTop(v) { if (arguments.length) { glide.y = v; window.scrollTo(0, v); } else return glide.on ? glide.y : window.scrollY; },
    getBoundingClientRect: () => ({ top: 0, left: 0, width: innerWidth, height: innerHeight })
  });
  ScrollTrigger.defaults({ scroller: body });

  let lastY = window.scrollY, lastT = performance.now(), idle = 0;
  const moving = v => {
    if (Math.abs(v) < .05 && !scrollState.scrolling) return;
    scrollState.velocity = v;
    if (!scrollState.scrolling) { scrollState.scrolling = true; syncLoops(); }
    clearTimeout(idle);
    idle = setTimeout(() => { scrollState.scrolling = false; scrollState.velocity = 0; syncLoops(); }, 160);
  };

  /* The glide (desktop). The page content sits in a fixed wrapper; the browser scrolls natively (wheel, trackpad, keys,
     scroll bar, find-in-page all just work) and every frame the content eases a share of the way to that position,
     moved by a transform, so each scroll glides out softly like Lenis.
     That only looks smooth while the browser draws every frame. Safari draws pages at 30 frames a second in macOS Low
     Power Mode (and when the Mac runs hot), and then ANY script-driven scroll, this one, Lenis, ScrollSmoother, moves
     in 30fps steps: on the detailed map that read as flicker. The browser's own scrolling isn't held back like that.
     So the glide is only on while the browser draws at full speed: a few frames are timed every few seconds and the
     page switches between the glide and native scrolling, only while it stands still, so the switch never shows. */
  // ms: the glide's time constant. With a mouse or trackpad 260 (Lenis' lerp ~0.062 per 60fps frame): slow and soft.
  // Under a finger a bit less, 200 (Lenis' touch lerp ~0.08), so the page still feels held by the finger
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const LAG = fine ? 260 : 200;
  let ticking = false;
  // (the scroll is in screen px, the content moved in its own: they differ while the page is zoomed to fit, fit.js)
  const draw = () => { const d = devicePixelRatio || 1; content.style.transform = `translate3d(0,${-toCss(Math.round(glide.y * d) / d)}px,0)`; };
  function tick(time, dt) {
    const to = window.scrollY, from = glide.y;
    glide.y += (to - glide.y) * (1 - Math.exp(-Math.min(Math.max(dt, 1), 50) / LAG));
    if (Math.abs(to - glide.y) < .4) glide.y = to;
    draw();
    moving((glide.y - from) / Math.max(dt, 1) * (1000 / 60));
    ScrollTrigger.update();
    if (glide.y === to) { gsap.ticker.remove(tick); ticking = false; }
  }
  const kick = () => { if (glide.on && !ticking) { ticking = true; gsap.ticker.add(tick); } };
  // the wrapper is as tall as the window; the page's real height lives on <body>, so the native scroll keeps its range
  const fit = () => { if (glide.on) body.style.height = content.offsetHeight + "px"; };
  const ro = typeof ResizeObserver !== "undefined" && new ResizeObserver(fit);

  const onScroll = () => {
    const now = performance.now(), y = window.scrollY, v = (y - lastY) / Math.max(1, now - lastT) * (1000 / 60);
    lastY = y; lastT = now;
    if (glide.on) kick(); else moving(v || .1);
  };
  addEventListener("scroll", onScroll, { passive: true });

  const glideOn = () => {
    if (glide.on || !ro) return;
    const y = window.scrollY, nav = document.querySelector(".nav");
    if (nav) root.style.setProperty("--nav-h", nav.offsetHeight + "px");
    body.style.height = root.scrollHeight + "px";      // the document keeps its height, so the scroll can't be clamped
    glide.on = true; glide.y = y;
    root.classList.add("smooth");
    draw(); fit(); ro.observe(content);
    if (window.scrollY !== y) window.scrollTo(0, y);
    ScrollTrigger.update();
    glideSubs.forEach(f => f(true));
  };
  const glideOff = () => {
    if (!glide.on) return;
    const y = window.scrollY;
    gsap.ticker.remove(tick); ticking = false;
    glide.on = false; ro.unobserve(content);
    root.classList.remove("smooth");
    content.style.transform = ""; body.style.height = "";
    if (window.scrollY !== y) window.scrollTo(0, y);
    ScrollTrigger.update();
    glideSubs.forEach(f => f(false));
  };
  // the browser may scroll the wrapper itself to show a focused field or a #link target: hand that to the page scroll
  if (wrapper) wrapper.addEventListener("scroll", () => {
    const s = wrapper.scrollTop; if (!s) return;
    wrapper.scrollTop = 0; if (glide.on) window.scrollTo(0, window.scrollY + s);
  });

  // on a touch screen, typing in a field hands the page back to the browser's own scrolling, so the on-screen keyboard
  // can push the field into view the way it always does
  const TEXT = "input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable=true]";
  const typing = () => { const a = document.activeElement; return !fine && !!a && !!a.matches && a.matches(TEXT); };
  if (!reduce && wrapper && content) {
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
      if (!want || on === glide.on) return;
      // switch only while the page stands still (no scroll, no glide, no open dialog): it never jumps under the reader
      if (scrollState.scrolling || ticking || gsap.isTweening(window) || root.style.overflow === "hidden" || body.style.overflow === "hidden") { setTimeout(apply, 400); return; }
      if (on) glideOn(); else glideOff();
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
    if (import.meta.hot) import.meta.hot.dispose(() => { clearInterval(every); document.removeEventListener("visibilitychange", onVis); glideOff(); });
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
  to = Math.max(0, Math.min(to, toScreen(document.documentElement.scrollHeight) - innerHeight));
  if (reduce) { window.scrollTo(0, to); return; }
  // with the glide on, the real scroll is eased there and the page follows it softly; any wheel / key takes over
  if (glide.on) { gsap.to(window, { scrollTo: { y: to, autoKill: true }, duration: Math.min(1.4, .7 + Math.abs(to - y) / 5000), ease: "power3.inOut", overwrite: true }); return; }
  // otherwise the browser's own smooth scroll: it runs off the page's thread, so it keeps the full frame rate even
  // when the page itself is held to 30fps (Low Power Mode)
  window.scrollTo({ top: to, behavior: "smooth" });
}

/** Smoothly scroll the page to an element. block: "start" (under the nav), "center" or "end". */
export function glideTo(el, { block = "start" } = {}) {
  if (!el) return;
  const pad = toScreen(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
  // measured where the page is drawn (with the glide on, that trails the real scroll for a moment)
  const r = el.getBoundingClientRect(), y = glide.on ? glide.y : window.scrollY;
  glideToY(block === "center" ? y + r.top - (innerHeight - r.height) / 2 : block === "end" ? y + r.bottom - innerHeight + 16 : y + r.top - pad);
}
