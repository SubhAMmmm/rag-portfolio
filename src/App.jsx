import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { scrollState, syncLoops } from "./lib/scroll.js";
import Nav from "./components/Nav.jsx";
import Hero from "./components/Hero.jsx";
import Work from "./components/Work.jsx";
import ProdSim from "./components/ProdSim.jsx";
import AskResume from "./components/AskResume.jsx";
import Skills from "./components/Skills.jsx";
import Extras from "./components/Extras.jsx";
import Contact from "./components/Contact.jsx";
import Terminal from "./components/Terminal.jsx";
import Palette from "./components/Palette.jsx";
import Hire from "./components/Hire.jsx";
import Tldr from "./components/Tldr.jsx";
import Frieze from "./components/Frieze.jsx";
import Cursor from "./components/Cursor.jsx";
import PrintShow from "./components/PrintShow.jsx";
import DayNight from "./components/DayNight.jsx";
import Backdrop from "./components/Backdrop.jsx";
import Intro from "./components/Intro.jsx";
import { TimeProvider } from "./lib/time.jsx";
import { ToastProvider, useToast, bus, reduceMotion } from "./lib/ui.jsx";

function Effects() {
  const toast = useToast();
  const [xray, setXray] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const offTheme = bus.on("theme", () => {
      const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
      root.dataset.theme = dark ? "light" : "dark";
      bus.emit("theme:manual");   // the day/night clock steps aside until the visitor time-travels again
    });


    let busy = false;
    const chaos = () => {
      if (busy) return; busy = true;
      const pool = [...document.querySelectorAll(".release,.kc-node,.item,.stage,.section-head h2,.hero-actions .btn,.name span,.role,.wheel-controls,.console,.ship,.email-line,.tf,.sim")]
        .filter(el => { const r = el.getBoundingClientRect(); return r.bottom > 60 && r.top < innerHeight && r.width > 0; });
      const victims = pool.sort(() => Math.random() - .5).slice(0, Math.min(7, pool.length));
      if (!victims.length) { busy = false; return; }
      toast(`Chaos monkey killed ${victims.length} pods`);
      const t0 = performance.now();
      victims.forEach(el => { el.classList.add("chaos-hit"); el.style.transform = reduceMotion ? "none" : `translate(${(Math.random() * 80 - 40).toFixed(0)}px,${(40 + Math.random() * 120).toFixed(0)}px) rotate(${(Math.random() * 36 - 18).toFixed(1)}deg)`; el.style.opacity = ".35"; el.style.filter = "grayscale(1)"; });
      setTimeout(() => {
        victims.forEach(el => { el.classList.remove("chaos-hit"); el.classList.add("chaos-heal"); el.style.transform = ""; el.style.opacity = ""; el.style.filter = ""; });
        setTimeout(() => { victims.forEach(el => el.classList.remove("chaos-heal")); toast(`Self-healed ${victims.length} pods in ${((performance.now() - t0) / 1000).toFixed(1)}s. Zero downtime.`); busy = false; }, 850);
      }, 1500);
    };
    const offChaos = bus.on("chaos", chaos);
    const offX = bus.on("xray", () => setXray(x => !x));

    let buf = "";
    const onKey = e => {
      const tag = (e.target.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "`") { e.preventDefault(); bus.emit("term:open"); return; }
      if (e.key === "x" || e.key === "X") bus.emit("xray");
      if (e.key === "Escape") setXray(false);
      if (e.key.length === 1) { buf = (buf + e.key.toLowerCase()).slice(-4); if (buf === "hire") { buf = ""; bus.emit("hire"); } }
    };
    addEventListener("keydown", onKey);
    return () => { offTheme(); offChaos(); offX(); removeEventListener("keydown", onKey); };
  }, [toast]);

  // scroll reveal, both ways (GSAP ScrollTrigger). Scrolling down, blocks rise in from below as they
  // enter; scrolling back up, they drop in from above. Flicker-proof by construction:
  //  - a block only animates in when it is hidden, so crossing a line back and forth never restarts it
  //  - it is reset to hidden only once it is completely off screen, so the reset is never seen
  //  - a glide, not a fade: content is always fully visible and just slides into place. Fading in from nothing left
  //    pale, half-there content on screen during a quick scroll, which read as flicker. (No scale either: Safari
  //    re-rasterises scaled text when the animation ends, a visible snap.)
  //  - only pieces up to half a screen tall: hiding a whole map / lab / chat panel left the screen half empty and
  //    washed out while scrolling, which read as flicker. Big blocks simply scroll in.
  //  - quick and early: it starts the moment a piece touches the edge of the screen and is done well before you
  //    are looking at it
  useEffect(() => {
    if (reduceMotion) return;
    const els = [];
    document.querySelectorAll("main > section:not(.hero) > .wrap").forEach(wrap => {
      [...wrap.children].forEach(ch => {
        if (ch.hasAttribute("data-noreveal")) return;   // animates itself, tied to the scroll (the chatbot)
        if (ch.classList.contains("section-head")) els.push(...ch.children); else els.push(ch);
      });
    });
    document.querySelectorAll("main > .frieze").forEach(el => els.push(el));
    const big = els.filter(el => el.getBoundingClientRect().height > innerHeight * .5);
    els.splice(0, els.length, ...els.filter(el => !big.includes(el)));
    const D = 28;   // px a piece glides on its way in
    const shown = new WeakSet();
    const reveal = dir => batch => {
      const hidden = batch.filter(el => !shown.has(el));
      if (!hidden.length) return;
      hidden.forEach(el => shown.add(el));
      // a fast fling: pieces arrive already in place. Gliding while the page rushes past makes them move against
      // their neighbours, which reads as jitter; the glide is for normal scrolling speeds
      if (Math.abs(scrollState.velocity) > 28) { gsap.killTweensOf(hidden); gsap.set(hidden, { clearProps: "transform" }); return; }
      gsap.fromTo(hidden, { y: D * dir },
        { y: 0, duration: .8, ease: "power2.out", stagger: .06, overwrite: true,
          onComplete() { gsap.set(this.targets(), { clearProps: "transform" }); } });
    };
    const reset = dir => el => { gsap.killTweensOf(el); gsap.set(el, { y: D * dir }); shown.delete(el); };
    gsap.set(els, { y: D });
    const triggers = [
      ...ScrollTrigger.batch(els, {
        start: "top bottom", end: "bottom top",
        onEnter: reveal(1),        // scrolling down: up from below
        onEnterBack: reveal(-1),   // scrolling up: down from above
      }),
      // fully off screen: get ready to come in again from that side
      ...els.map(el => ScrollTrigger.create({ trigger: el, start: "top bottom", end: "bottom top",
        onLeave: () => reset(-1)(el), onLeaveBack: () => reset(1)(el) })),
    ];
    // page height changed (chat answers, the lab...): re-measure the trigger lines, but never in the middle of a scroll
    let rt = 0, lastH = document.documentElement.scrollHeight;
    const ro = new ResizeObserver(() => {
      clearTimeout(rt);
      rt = setTimeout(function again() {
        const h = document.documentElement.scrollHeight;
        if (Math.abs(h - lastH) < 24) return;
        if (scrollState.scrolling) { rt = setTimeout(again, 200); return; }
        lastH = h; ScrollTrigger.refresh();
      }, 300);
    });
    ro.observe(document.querySelector("main") || document.body);
    return () => { clearTimeout(rt); ro.disconnect(); triggers.forEach(t => t.kill()); gsap.killTweensOf(els); gsap.set(els, { clearProps: "opacity,visibility,transform" }); };
  }, []);

  // sections off screen pause their decorative animations (resumed the moment they come back into view), so the
  // browser isn't restyling and repainting things nobody can see on every frame
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const els = [...document.querySelectorAll("main > section, main > .frieze, main > .bx, body > #root > footer, footer")];
    const io = new IntersectionObserver(es => { es.forEach(e => e.target.toggleAttribute("data-off", !e.isIntersecting)); syncLoops(); }, { rootMargin: "200px 0px" });
    els.forEach(el => io.observe(el));
    return () => { io.disconnect(); els.forEach(el => el.removeAttribute("data-off")); };
  }, []);

  useEffect(() => { document.body.classList.toggle("xray", xray); if (xray) toast("X-ray on: every section shows its React component. Press X again to turn it off."); }, [xray, toast]);
  return null;
}

export default function App() {
  return (
    <ToastProvider>
      <TimeProvider>
      <Effects />
      <DayNight />
      <Nav />
      {/* the page itself lives in the glide's wrapper (lib/scroll.js); the nav and the overlays stay outside it, so their
          fixed / sticky positioning keeps working */}
      {createPortal(<>
      <main id="top">
        <Hero />
        <Backdrop />
        <Work />
        <Frieze />
        <AskResume />
        <Frieze />
        <Skills />
        <Frieze />
        <ProdSim />
        <Frieze />
        <Extras />
        <Frieze />
        <Contact />
      </main>
      <footer data-component="Footer">
        <div className="wrap">
          <p>The wheel is a ship’s helm on a Kubernetes plate: eight stages, one loop. Every release steers the next one, and the wheel never stops turning.</p>
          <p className="foot-tricks">Type “hire” anywhere. Press X for x-ray. <button className="play-btn" type="button" onClick={() => bus.emit("chaos")}>Release the chaos monkey</button></p>
          <p>© {new Date().getFullYear()} Subham Sahu</p>
        </div>
      </footer>
      </>, document.getElementById("smooth-content"))}
      <Terminal />
      <Palette />
      <Hire />
      <PrintShow />
      <Tldr />
      <Cursor />
      <Intro />
      </TimeProvider>
    </ToastProvider>
  );
}
