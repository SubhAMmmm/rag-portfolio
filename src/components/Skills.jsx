import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SKILLS } from "../lib/data.js";
import { bus, reduceMotion } from "../lib/ui.jsx";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// list view: a Kubernetes cluster. each group is a node, each tool a pod that gets scheduled and turns Running
const NODE = { "Azure": ["#2F7FE0", "azure"], "AWS": ["#E8890C", "aws"], "DevOps & CI/CD": ["#326CE5", "devops"], "GenAI & ML": ["#8B5CF6", "genai"], "Languages & data": ["#C99212", "lang"] };
const ICON = {
  azure: <path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.1 4.5 4.5 0 0 0 7 18z" />,
  aws: <><path d="M12 3l9 4.5-9 4.5-9-4.5z" /><path d="M3 12l9 4.5 9-4.5" /><path d="M3 16.5L12 21l9-4.5" /></>,
  devops: <path d="M12 12c-2-2.7-3.6-4-5.5-4a4 4 0 0 0 0 8c1.9 0 3.5-1.3 5.5-4zm0 0c2 2.7 3.6 4 5.5 4a4 4 0 0 0 0-8c-1.9 0-3.5 1.3-5.5 4z" />,
  genai: <><path d="M10 3.5l1.6 4.4L16 9.5l-4.4 1.6L10 15.5l-1.6-4.4L4 9.5l4.4-1.6z" /><path d="M17.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" /></>,
  lang: <><path d="M8.5 7L3.5 12l5 5" /><path d="M15.5 7l5 5-5 5" /><path d="M13.5 4.5l-3 15" /></>,
};
const POD_COUNT = SKILLS.reduce((n, g) => n + g.items.length, 0);

function Cluster({ enter, force, minH }) {
  // phones and tablets: the chests open one at a time, the first one open to begin with (desktop always shows everything).
  // force ("open" / "shut"): every chest so, for measuring (Skills)
  const [open, setOpen] = useState(0);
  let n = 0;
  const isOpen = r => (force ? force === "open" : open === r);
  return (
    <div className={"kc" + (enter ? " enter" : "")} style={minH ? { minHeight: minH } : undefined}>
      <div className="kc-head">
        <span className="kc-name"><span className="kc-helm" aria-hidden="true">☸</span> cluster/<b>subham-prod</b></span>
        <span className="kc-stat"><i aria-hidden="true" />{SKILLS.length} nodes · {POD_COUNT} pods · all Running</span>
      </div>
      <div className="kc-nodes">
        {SKILLS.map((g, r) => {
          const [c, ns] = NODE[g.name] || ["#4A5578", "misc"];
          return (
            <div className={"kc-node" + (isOpen(r) ? " open" : " shut")} key={g.name} style={{ "--c": c, "--i": r }}>
              <span className="kc-lock" aria-hidden="true" />
              <button type="button" className="kc-toggle" tabIndex={force ? -1 : undefined} aria-expanded={isOpen(r)} aria-label={`${isOpen(r) ? "Close" : "Open"} ${g.name}: ${g.items.length} tools`} onClick={() => setOpen(open === r ? -1 : r)}><i aria-hidden="true" /></button>
              <div className="kc-side">
                <div className="kc-node-head">
                  <span className="kc-node-ic" aria-hidden="true"><svg viewBox="0 0 24 24">{ICON[ns]}</svg></span>
                  <div className="kc-node-title"><small>node/{ns}</small><h3>{g.name}</h3></div>
                  <span className="kc-cap" aria-label={`${g.items.length} of ${g.items.length} pods running`}><b>{g.items.length}/{g.items.length}</b><i><em /></i></span>
                </div>
                <code className="kc-cmd" aria-hidden="true">$ kubectl get pods -n {ns}</code>
              </div>
              <ul className="kc-pods">
                {g.items.map(t => <li key={t} className="kc-pod" style={{ "--k": n++ }}><i aria-hidden="true" />{t}</li>)}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const slug = s => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

function Plan() {
  return <>
    <span className="dim">$ terraform plan</span>{"\n\nTerraform will perform the following actions:\n\n"}
    {SKILLS.map(g => <React.Fragment key={g.name}>
      <span className="dim">{`  # engineer_toolkit.${slug(g.name)} will be created\n`}</span>
      <span className="add">{`  + resource "engineer_toolkit" "${slug(g.name)}" {\n`}</span>
      {"      + owner   = "}<span className="str">"subham_sahu"</span>{"\n      + level   = "}<span className="str">"production"</span>{"\n      + tools   = [\n"}
      {g.items.map(t => <React.Fragment key={t}>{"          + "}<span className="str">"{t}"</span>{",\n"}</React.Fragment>)}
      {"        ]\n    }\n\n"}
    </React.Fragment>)}
    <b>Plan:</b>{` ${SKILLS.length} to add, 0 to change, 0 to destroy.`}
  </>;
}

export default function Skills() {
  const [view, setView] = useState("plan");
  const [applied, setApplied] = useState([]);
  const [applying, setApplying] = useState(false);
  const outRef = useRef(null), segRef = useRef(null), tfRef = useRef(null);
  const [switched, setSwitched] = useState(false); // animate the views only after the visitor switches
  /* The captain's scroll unrolls as it scrolls into view, and rolls back up as it scrolls back out: the scroll sets how
     far it is open, and the paper's window, the paper and the bottom roller glide there (styles.css, .tf-win), each a
     CSS transition of a transform, which the compositor plays at the screen's own rate (even while Safari holds the
     page's own drawing to 30 frames a second). It starts as the scroll's top comes onto the screen and is open by the
     time 90% of it is on screen (or, if it is taller than the screen, as it fills it). Switching to this view unrolls it
     from closed to where the scroll has it. */
  const switchedRef = useRef(false); switchedRef.current = switched;
  useEffect(() => {
    const el = tfRef.current; if (!el || reduceMotion) return;
    const win = el.querySelector(".tf-win"), paper = el.querySelector(".tf-paper"), rod = el.querySelector(".tf-rod.b");
    // (on a touch screen it goes where the scroll has it, step for step, no glide: a glide restarted on every scroll step
    // flickers there; .tf.direct, styles.css)
    const direct = matchMedia("(hover: none), (pointer: coarse)").matches;
    el.classList.toggle("direct", direct);
    let target = -1, first = true, slow = 0;
    // the paper's height: read when it changes (the ResizeObserver, below), never on a step of the
    // scroll, where reading it after the frame's other scroll effects had written their styles made the browser lay the
    // page out again in the middle of the frame
    let h0 = paper.offsetHeight;
    // u (0..1): how far open. The window's bottom edge (and the roller on it) runs from just under the top roller to the
    // paper's foot; the paper slides back by as much, so it stays put
    const put = u => {
      const ph = h0, e = 18 + u * (ph - 18), t = `translateY(${(e - ph).toFixed(1)}px)`;
      win.style.transform = t; rod.style.transform = t; paper.style.transform = `translateY(${(ph - e).toFixed(1)}px)`;
      // (on a touch screen the log only scrolls by itself once the paper lies open: the log fills most of a phone's
      // screen, and a finger on it scrolled it instead of the page, so the page stopped and the paper stopped unrolling
      // halfway, or rolling back up)
      if (direct) el.classList.toggle("open", u >= 1);
    };
    const still = u => { el.classList.add("still"); put(u); void el.offsetWidth; el.classList.remove("still"); };
    const go = prog => {
      const q = direct ? 4000 : 240, u = Math.round(prog * q) / q;
      if (first) {
        first = false; target = u;
        if (!switchedRef.current) { still(u); return; }
        // (switched to: from closed, unhurried)
        still(0); el.classList.add("slow"); requestAnimationFrame(() => put(u)); slow = setTimeout(() => el.classList.remove("slow"), 1300);
        return;
      }
      if (u !== target) { target = u; put(u); }
    };
    const when = () => {
      const vh = innerHeight, h = el.getBoundingClientRect().height, from = Math.round(vh * .97);
      return [`top ${from}px`, `top ${Math.round(Math.min(from - 200, Math.max(0, vh - .86 * h)))}px`];
    };
    // On a touch screen, unrolled by the scroll, its roller ran along the screen's foot, out of sight. There it unrolls
    // by itself, all the way, once its top crosses a line, and rolls itself back up once the page goes back above that
    // (each from wherever it is, if it was still moving). On a phone the line is 40% up from the screen's foot; on a
    // tablet it is where the whole open scroll is on screen (but no less than 40% up, nor more than 65%)
    const auto = direct;
    const line = () => {
      const vh = innerHeight; if (innerWidth <= 640) return Math.round(vh * .6);
      return Math.round(Math.max(vh * .35, Math.min(vh * .6, vh - el.offsetHeight - 40)));
    };
    const now = { u: 0 };
    const roll = open => {
      const to = open ? 1 : 0; target = to;
      gsap.to(now, { u: to, duration: .3 + 1.1 * Math.abs(to - now.u), ease: "power2.inOut", overwrite: true, onUpdate: () => put(now.u) });
    };
    const st = auto
      ? ScrollTrigger.create({ trigger: el, start: () => `top ${line()}px`, end: "max",
          onToggle: self => roll(self.isActive),
          onRefresh: () => { if (!first) return; first = false; const on = el.getBoundingClientRect().top <= line();
            if (on && switchedRef.current) { now.u = 0; still(0); roll(true); } else { now.u = on ? 1 : 0; target = now.u; still(now.u); } } })
      : ScrollTrigger.create({ trigger: el, start: () => when()[0], end: () => when()[1], onUpdate: self => go(self.progress), onRefresh: self => go(self.progress) });
    if (first) { if (auto) st.vars.onRefresh(st); else go(st.progress); }
    // the paper grows as the plan is applied: keep it where it is, at its new size
    const ro = new ResizeObserver(() => { const h = paper.offsetHeight; if (h !== h0) { h0 = h; if (target >= 0) still(auto ? now.u : target); } });
    ro.observe(paper);
    return () => { st.kill(); gsap.killTweensOf(now); ro.disconnect(); clearTimeout(slow); el.classList.remove("slow", "still", "direct", "open"); for (const x of [win, paper, rod]) x.style.transform = ""; };
  }, [view]);
  const [ind, setInd] = useState(null);           // sliding pill under the active view button
  useLayoutEffect(() => {
    const place = () => { const b = segRef.current && segRef.current.querySelector('[aria-pressed="true"]'); if (b) setInd({ x: b.offsetLeft, w: b.offsetWidth }); };
    place();
    const ro = new ResizeObserver(place); ro.observe(segRef.current);
    return () => ro.disconnect();
  }, [view]);
  /* Both views are the same size: the list's height sets it (on a phone, its tallest, with the biggest chest open), and
     the plan's log stretches or shrinks so the whole scroll is exactly that tall. The list is measured in two copies
     nobody sees (every chest shut, every chest open), so it is known before it is ever shown, and again whenever its
     width or fonts change it. */
  const meas = useRef(null);
  const [boxH, setBoxH] = useState(0);
  useLayoutEffect(() => {
    const m = meas.current; if (!m) return;
    const calc = () => {
      const [shut, open] = [...m.children].map(c => c.firstElementChild);
      if (!shut || !open) return;
      const a = [...shut.querySelectorAll(".kc-node")], b = [...open.querySelectorAll(".kc-node")];
      const most = Math.max(0, ...b.map((el, i) => el.offsetHeight - (a[i] ? a[i].offsetHeight : 0)));
      const h = Math.round(shut.offsetHeight + most);
      setBoxH(o => (Math.abs(o - h) > 1 ? h : o));
    };
    calc();
    const ro = new ResizeObserver(calc); [...m.children].forEach(c => ro.observe(c.firstElementChild));
    return () => ro.disconnect();
  }, []);
  // the plan: its log takes whatever height is left once the rollers, title and buttons are in
  useLayoutEffect(() => {
    if (view !== "plan" || !boxH || !tfRef.current || !outRef.current) return;
    const tf = tfRef.current, out = outRef.current;
    const fit = () => {
      const rest = tf.offsetHeight - out.offsetHeight, h = Math.max(260, boxH - rest);
      if (Math.abs(out.offsetHeight - h) > 1) out.style.height = h + "px";
    };
    out.style.maxHeight = "none"; out.style.boxSizing = "border-box";
    fit();
    const ro = new ResizeObserver(fit); ro.observe(tf);
    return () => ro.disconnect();
  }, [view, boxH]);
  const show = v => { if (v !== view) setSwitched(true); setView(v); if (v === "plan") setApplied([]); };
  useEffect(() => bus.on("skills:plan", () => { setView("plan"); setApplied([]); }), []);
  useEffect(() => { if (outRef.current && applied.length) outRef.current.scrollTop = outRef.current.scrollHeight; }, [applied]);

  const apply = () => {
    setApplying(true);
    const lines = [{ c: "dim", t: "\n\n$ terraform apply -auto-approve\n" }];
    SKILLS.forEach(g => { lines.push({ t: `engineer_toolkit.${slug(g.name)}: Creating...` }); lines.push({ c: "ok", t: `engineer_toolkit.${slug(g.name)}: Creation complete after 2y [id=${slug(g.name)}-prod]` }); });
    lines.push({ c: "ok", t: `\nApply complete! Resources: ${SKILLS.length} added, 0 changed, 0 destroyed.\n\nOutputs:\n\n  contact = "subham.jobs7@gmail.com"\n  status  = "ready to join your team"` });
    let i = 0;
    const step = () => { const line = lines[i]; setApplied(a => [...a, line]); i++; if (i < lines.length) setTimeout(step, reduceMotion ? 30 : (lines[i - 1].t.includes("Creating") ? 600 : 170)); else setApplying(false); };
    step();
  };

  return (
    <section className="section" id="skills" data-component="Skills">
      <div className="wrap">
        <div className="section-head">
          <h2>The toolbox</h2>
          <div>
            <p>What I reach for, grouped by where it lives. Or see it the way I’d provision it.</p>
            <div className={`seg ${view}`} role="group" aria-label="Skills view" ref={segRef}>
              <span className="seg-ind" aria-hidden="true" style={ind ? { transform: `translateX(${ind.x}px)`, width: ind.w } : { opacity: 0 }} />
              <button type="button" className="seg-btn" aria-pressed={view === "list"} onClick={() => show("list")}>List</button>
              <button type="button" className="seg-btn" aria-pressed={view === "plan"} onClick={() => show("plan")}>terraform plan</button>
            </div>
          </div>
        </div>
        {view === "plan" ? (
          <div className={"tf" + (switched ? " enter" : "") + (applied.length && !applying ? " done" : "")} key="plan" ref={tfRef}>
            <span className="tf-rod" aria-hidden="true"><i className="tf-wind" /></span>
            <div className="tf-win"><div className="tf-paper">
              <svg className="tf-rose" viewBox="-50 -50 100 100" aria-hidden="true">
                <circle r="44" /><circle r="36" /><circle r="9" />
                <path d="M0-47L6-6 0 0-6-6zM0 47L6 6 0 0-6 6zM-47 0L-6-6 0 0-6 6zM47 0L6-6 0 0 6 6z" />
                <path className="tf-rose-d" d="M-27-27L-3-5 0 0-5-3zM27 27L3 5 0 0 5 3zM27-27L5-3 0 0 3-5zM-27 27L-5 3 0 0-3 5z" />
              </svg>
              <div className="tf-title">
                <span className="tf-ribbon"><span aria-hidden="true">🏴‍☠️</span> Captain’s orders</span>
                <small>skills.tf · {SKILLS.length} chests · {POD_COUNT} tools</small>
              </div>
              <pre className="tf-out" ref={outRef} tabIndex={0}><Plan />{applied.map((l, i) => <React.Fragment key={i}>{"\n"}<span className={l.c || ""}>{l.t}</span></React.Fragment>)}</pre>
              <div className="tf-actions">
                <button className="btn btn-solid tf-seal" type="button" onClick={apply} disabled={applying || applied.length > 0}><i aria-hidden="true">⚓</i>terraform apply</button>
                <span className="muted">{applied.length && !applying ? <>Provisioned. <a href="#contact">Get in touch</a> to put it to work.</> : "Apply to provision these skills on your team."}</span>
                <span className="tf-stamp" aria-hidden="true">Provisioned<small>⚓ seal of the crew ⚓</small></span>
              </div>
            </div></div>
            <span className="tf-rod b" aria-hidden="true"><i className="tf-wind" /><i className="tf-tassel" /></span>
          </div>
        ) : (
          <Cluster key="list" enter={switched} minH={boxH || undefined} />
        )}
        <div className="kc-measure" ref={meas} aria-hidden="true" inert="" data-noreveal="">
          <div><Cluster force="shut" /></div>
          <div><Cluster force="open" /></div>
        </div>
      </div>
    </section>
  );
}
