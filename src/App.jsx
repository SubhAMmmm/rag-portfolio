import React, { useEffect, useState } from "react";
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
import Tldr from "./components/Tldr.jsx";
import Frieze from "./components/Frieze.jsx";
import Cursor from "./components/Cursor.jsx";
import PrintShow from "./components/PrintShow.jsx";
import DayNight from "./components/DayNight.jsx";
import Backdrop from "./components/Backdrop.jsx";
import { TimeProvider } from "./lib/time.jsx";
import { ToastProvider, useToast, bus, confetti, copyText, reduceMotion } from "./lib/ui.jsx";
import { EMAIL } from "./lib/data.js";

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

    const hire = async () => { bus.emit("wheel:spin"); confetti(); toast((await copyText(EMAIL)) ? `Excellent choice. My email is on your clipboard: ${EMAIL}` : `Excellent choice. Reach me at ${EMAIL}`); };
    const offHire = bus.on("hire", hire);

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
      if (e.key.length === 1) { buf = (buf + e.key.toLowerCase()).slice(-4); if (buf === "hire") { buf = ""; hire(); } }
    };
    addEventListener("keydown", onKey);
    return () => { offTheme(); offHire(); offChaos(); offX(); removeEventListener("keydown", onKey); };
  }, [toast]);

  // scroll reveal: section headings and blocks fade + rise in as they enter the viewport
  useEffect(() => {
    if (reduceMotion || typeof IntersectionObserver === "undefined") return;
    const els = [];
    document.querySelectorAll("main > section:not(.hero) > .wrap").forEach(wrap => {
      [...wrap.children].forEach(ch => {
        if (ch.classList.contains("section-head")) els.push(...ch.children); else els.push(ch);
      });
    });
    document.querySelectorAll("main > .frieze, footer .wrap > *").forEach(el => els.push(el));
    const pending = els.filter(el => el.getBoundingClientRect().top > innerHeight * .92);   // don't hide what's already visible
    const done = el => { el.classList.remove("rv", "in"); el.style.removeProperty("--rv-d"); };
    pending.forEach(el => el.classList.add("rv"));
    const io = new IntersectionObserver(entries => {
      let n = 0;
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target; io.unobserve(el);
        el.style.setProperty("--rv-d", `${Math.min(n++, 4) * 90}ms`);
        el.classList.add("in");
        const end = ev => { if (ev.target !== el || ev.propertyName !== "transform") return; el.removeEventListener("transitionend", end); done(el); };
        el.addEventListener("transitionend", end);
        setTimeout(() => done(el), 1600);   // safety net
      });
    }, { rootMargin: "0px 0px -8% 0px" });
    pending.forEach(el => io.observe(el));
    return () => { io.disconnect(); pending.forEach(done); };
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
      <main id="top">
        <Hero />
        <Backdrop />
        <Work />
        <Frieze />
        <ProdSim />
        <Frieze />
        <AskResume />
        <Frieze />
        <Skills />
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
      <Terminal />
      <Palette />
      <PrintShow />
      <Tldr />
      <Cursor />
      </TimeProvider>
    </ToastProvider>
  );
}
