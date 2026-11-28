import React, { useEffect, useRef, useState } from "react";
import { EMAIL, PROFILE_LINKS, RESUME_PDF, RESUME_FILE, resume } from "../lib/data.js";
import { copyText, reduceMotion, useToast } from "../lib/ui.jsx";
import { istTime } from "../lib/sun.js";
import ResumeButton from "./ResumeButton.jsx";

const MAIL_API = ((import.meta.env && import.meta.env.VITE_MAIL_API) || "").replace(/\/$/, "");

/* Right-hand panel: the hiring pitch written as a Kubernetes manifest that types itself in when scrolled into view. */
const K = t => <span className="y-k">{t}</span>;
const V = t => <span className="y-v">{t}</span>;
const S = t => <span className="y-s">{t}</span>;
const Cm = t => <span className="y-c">{t}</span>;
function Manifest({ onApply }) {
  const [time, setTime] = useState(istTime());
  const [shown, setShown] = useState(reduceMotion ? 99 : 0);
  const ref = useRef(null);
  useEffect(() => { const t = setInterval(() => setTime(istTime()), 30000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (reduceMotion) return;
    let timer;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      timer = setInterval(() => setShown(n => { if (n >= 99) { clearInterval(timer); return n; } return n + 1; }), 110);
    }, { threshold: .35 });
    io.observe(ref.current);
    return () => { io.disconnect(); clearInterval(timer); };
  }, []);
  const lines = [
    <>{K("apiVersion")}: {S("careers/v1")}</>,
    <>{K("kind")}: {V("Engineer")}</>,
    <>{K("metadata")}:</>,
    <>  {K("name")}: {S("subham-sahu")}</>,
    <>  {K("labels")}: {"{ "}{K("role")}: {S("devops")}, {K("focus")}: {S("genai")}{" }"}</>,
    <>  {K("annotations")}:</>,
    <>    {K("linkedin")}: <a className="y-link" href={PROFILE_LINKS.linkedin} target="_blank" rel="noopener noreferrer">{S("in/subhamsahu21")}</a></>,
    <>    {K("resume")}: <a className="y-link" href={RESUME_PDF} download={RESUME_FILE}>{S("Subham_Sahu_Resume.pdf")}</a>  {Cm("# click to download")}</>,
    <>    {K("github")}: <a className="y-link" href={PROFILE_LINKS.github} target="_blank" rel="noopener noreferrer">{S("SubhAMmmm")}</a></>,
    <>{K("spec")}:</>,
    <>  {K("location")}: {S("Bhubaneswar, IN")}  {Cm(`# ${time} IST`)}</>,
    <>  {K("clouds")}: [{S("azure")}, {S("aws")}]</>,
    <>  {K("stack")}: [{S("terraform")}, {S("k8s")}, {S("argo-cd")}, {S("langgraph")}]</>,
    <>  {K("experience")}: {V("2y+")}</>,
    <>  {K("openTo")}: [{S("devops")}, {S("platform")}, {S("genai")}]</>,
    <>{K("status")}:</>,
    <>  {K("phase")}: <span className="y-run"><i aria-hidden="true" />Running</span></>,
    <>  {K("ready")}: {V("true")}  {Cm("# replies by email")}</>
  ];
  return (
    <aside className="manifest" ref={ref} aria-label="About me, written as a Kubernetes manifest">
      <div className="mf-bar"><span className="mf-dots" aria-hidden="true"><i /><i /><i /></span><span className="mf-file">hire-subham.yaml</span><span className="mf-badge">k8s</span></div>
      <pre className="mf-code">{lines.map((l, i) => (
        <span key={i} className={"mf-line" + (i < shown ? " on" : "")}><span className="mf-ln" aria-hidden="true">{String(i + 1).padStart(2, " ")}</span>{l}{i === Math.min(shown, lines.length) - 1 && shown < lines.length + 6 && <span className="mf-caret" aria-hidden="true" />}{"\n"}</span>
      ))}</pre>
      <button type="button" className="mf-apply" onClick={onApply}>
        <span className="mf-prompt">$</span> kubectl apply -f hire-subham.yaml
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
      </button>
    </aside>
  );
}

export default function Contact() {
  const toast = useToast();
  const [msg, setMsg] = useState(""); const [name, setName] = useState(""); const [from, setFrom] = useState(""); const [hp, setHp] = useState("");
  const [log, setLog] = useState([]); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const wait = ms => new Promise(r => setTimeout(r, reduceMotion ? 60 : ms));
  const mark = (n, patch) => setLog(l => l.map((x, i) => (i === n ? { ...x, ...patch } : x)));

  const ship = async e => {
    e.preventDefault();
    const m = msg.trim(), em = from.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { setNote("Add your email so I can reply."); return; }
    if (m.length < 5) { setNote("Write at least a few words first."); return; }
    setNote(""); setBusy(true);
    const steps = [`lint      ${m.split(/\s+/).length} words, tone friendly`, "build     packaging your message", "test      checking the reply-to address", `deploy    to ${EMAIL}`];
    setLog(steps.map(t => ({ t, done: false })));
    for (let n = 0; n < 3; n++) { await wait(n ? 450 : 250); mark(n, { done: true }); }
    try {
      const r = await fetch(`${MAIL_API}/api/contact`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.trim(), email: em, message: m, website: hp }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        mark(3, { done: true }); setNote("Shipped. Your message is in my inbox, I’ll reply soon."); setMsg(""); toast("Message sent");
      } else if (r.status === 400 || r.status === 429) {
        mark(3, { fail: true }); setNote(j.error || "Couldn’t send that. Check the fields and try again.");
      } else throw new Error(j.error || r.status);
    } catch {
      mark(3, { fail: true, t: "deploy    server unreachable, opening your email app" });
      setNote("The server couldn’t send it, so your email app is opening instead.");
      location.href = `mailto:${EMAIL}?subject=${encodeURIComponent("Hello from your portfolio")}&body=${encodeURIComponent(m)}`;
    }
    setBusy(false);
  };
  return (
    <section className="contact" id="contact" data-component="Contact">
      <div className="wrap contact-grid">
        <div className="contact-main">
        <h2>Let’s build something that ships.</h2>
        <p>I’m interested in DevOps, platform, and GenAI engineering work. The quickest way to reach me is email.</p>
        <div className="email-line">
          <a className="email" href={`mailto:${EMAIL}`}>{EMAIL}</a>
          <button className="btn btn-ghost" type="button" onClick={async () => toast((await copyText(EMAIL)) ? "Email copied" : "Couldn’t copy. Select the address instead.")}>Copy email</button>
        </div>
        <form className="ship" onSubmit={ship}>
          <h3>Ship me a message</h3>
          <p>Write a note and it goes through a tiny pipeline straight to my inbox.</p>
          <div className="ship-fields">
            <label><span className="sr-only">Your name</span><input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Your name" maxLength={100} autoComplete="name" /></label>
            <label><span className="sr-only">Your email</span><input type="email" value={from} onChange={e => setFrom(e.target.value)} placeholder="you@company.com" maxLength={200} autoComplete="email" required /></label>
          </div>
          <input className="hp" type="text" tabIndex={-1} autoComplete="off" value={hp} onChange={e => setHp(e.target.value)} aria-hidden="true" />
          <label htmlFor="shipText" className="sr-only">Your message</label>
          <textarea id="shipText" value={msg} onChange={e => setMsg(e.target.value)} placeholder="Hi Subham, we’re hiring for a platform engineer and..." maxLength={5000} />
          <div className="ship-row"><button className="btn btn-solid" type="submit" disabled={busy}>Ship it</button><span className="muted">{note}</span></div>
          <ol className="ship-log" aria-live="polite">{log.map((l, i) => <li key={i} className={l.done ? "done" : l.fail ? "fail" : ""}><b>{l.done ? "✓" : l.fail ? "✕" : "·"}</b><span>{l.t}</span></li>)}</ol>
        </form>
        <div className="links">
          <ResumeButton variant="pill" />
          <a className="btn btn-ghost" href={`tel:${resume.phone.replace(/\s/g, "")}`}>Call {resume.phone}</a>
          {PROFILE_LINKS.linkedin && <a className="btn btn-ghost" href={PROFILE_LINKS.linkedin} target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3zM9 9h3.8v1.7h.05c.53-1 1.83-2.05 3.77-2.05C20.6 8.65 21 11.2 21 14.5V21h-4v-5.8c0-1.4-.03-3.2-1.95-3.2-1.95 0-2.25 1.5-2.25 3.1V21H9z" /></svg>LinkedIn</a>}
          {PROFILE_LINKS.github && <a className="btn btn-ghost" href={PROFILE_LINKS.github} target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.27 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z" /></svg>GitHub</a>}
        </div>
        </div>
        <Manifest onApply={() => { const t = document.getElementById("shipText"); if (t) { t.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" }); t.focus({ preventScroll: true }); } }} />
      </div>
    </section>
  );
}
