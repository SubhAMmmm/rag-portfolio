import React, { useEffect, useRef, useState } from "react";
import { useCapability } from "../lib/claude.js";
import { retrieve, guard, splitFollowups, answerWithClaude, answerLocal } from "../lib/rag.js";
import { resume, EMAIL, PROFILE_LINKS, RESUME_PDF, RESUME_FILE } from "../lib/data.js";
import { istTime } from "../lib/sun.js";
import { bus, scrollToId, reduceMotion } from "../lib/ui.jsx";
import { useTime } from "../lib/time.jsx";

const PROJECTS = {
  klarifai: ["Klarifai Notebook", "Multimodal agentic RAG over documents, audio and video for Johnson & Johnson, VISA and Coca-Cola. LangGraph, Azure OpenAI, Gemini, pgvector, FAISS, guardrails. Parsing costs down ~70%."],
  rcg: ["RCG Platform, Coca-Cola", "GitHub Actions CI/CD for Angular 17 and .NET 10 on Azure App Services. GitFlow, private self-hosted runners, Service Principals, least-privilege RBAC. Releases under 30 minutes."],
  visa: ["VISA Process Automation", "Whole Azure stack in Terraform: VNet, Container Apps, Functions, ADLS Gen2, Service Bus, ACR, Event Grid. 7+ FastAPI microservices, event-driven. One terraform apply."],
  marinkai: ["MarinkAI User Management", "AWS from zero: Elastic Beanstalk, S3 + CloudFront, SES, Secrets Manager, scoped IAM. Every merge deploys, no secrets in code."],
  gitops: ["GitOps on AWS (project)", "Jenkins CI + Argo CD on Kubernetes. The cluster reconciles from Git, no manual kubectl."],
  leads: ["Lead conversion prediction (project)", "Logistic regression in Python with feature selection, scored on precision, recall and ROC-AUC."]
};
const PODS = ["github-actions", "jenkins", "argo-cd", "docker", "kubernetes", "terraform", "azure-container-apps", "azure-functions", "service-bus", "event-grid", "aws-elastic-beanstalk", "s3-cloudfront", "secrets-manager", "langgraph", "llamaindex", "azure-openai", "gemini", "pgvector", "faiss", "fastapi", "django", "postgresql"];
const WHEEL = ["      .-~~~~~-.     ", "    /  \\  |  /  \\   ", "   |--- (SS) ---|  ", "    \\  /  |  \\  /   ", "      '-~~~~~-'     "];
const C = (cls, t) => ({ cls, t });

export default function Terminal() {
  const sample = useCapability("sample");
  const clock = useTime();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [lines, setLines] = useState([]);
  const [val, setVal] = useState("");
  const hist = useRef([]), hIdx = useRef(0), booted = useRef(false), outRef = useRef(null), inRef = useRef(null), ret = useRef(null);

  const print = (...ls) => setLines(x => [...x, ...ls.map(l => (typeof l === "string" ? [C("", l)] : Array.isArray(l) ? l : [l]))]);
  // closing: the screen collapses to a line, then a dot, like an old CRT switching off
  const close = () => {
    const done = () => { setOpen(false); setClosing(false); ret.current && ret.current.focus && ret.current.focus({ preventScroll: true }); };
    if (reduceMotion) return done();
    setClosing(true); setTimeout(done, 360);
  };
  const later = (fn, ms = 350) => setTimeout(() => { close(); fn(); }, ms);

  useEffect(() => bus.on("term:open", () => { ret.current = document.activeElement; setClosing(false); setOpen(true); }), []);
  useEffect(() => {
    if (!open) return;
    if (!booted.current) {
      booted.current = true;
      const boot = [[C("d", "Dev OS 2.0 (React build), kernel 2024.10-brandscapes")], [C("d", "Mounting /projects ... ok")], [C("d", "Indexing resume for RAG ... " + resume.chunks.length + " passages")], ["Welcome. Type ", C("s", "help"), " to look around, or ", C("s", "ask"), " followed by any question."].map(x => typeof x === "string" ? C("", x) : x)];
      boot.forEach((l, i) => setTimeout(() => print(l), reduceMotion ? 0 : 550 + i * 140));
    }
    setTimeout(() => inRef.current && inRef.current.focus(), reduceMotion ? 30 : 500);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (outRef.current) outRef.current.scrollTop = outRef.current.scrollHeight; }, [lines]);

  async function askRag(question) {
    const g = guard(question);
    if (!g.ok) { print([C("r", `guardrail: blocked (${g.reason})`)]); return; }
    const hits = retrieve(question, 5);
    print([C("d", `retrieved ${hits.length} passages: ${hits.map(h => h.id).join(", ")}`)]);
    if (!sample) { print(answerLocal(hits)); return; }
    print([C("d", "thinking…")]);
    try {
      const text = await answerWithClaude(sample, question, hits, [], { onText: () => {} });
      setLines(x => x.slice(0, -1));
      print(splitFollowups(text).answer);
    } catch (e) { setLines(x => x.slice(0, -1)); print(e && e.code === "not_granted" ? answerLocal(hits) : [C("r", "couldn’t reach the model, try again")]); }
  }

  const CMDS = {
    help: () => print([C("c", "Things you can type")], ...[
      ["ask <question>", "ask the resume RAG anything"], ["whoami", "who is this"], ["neofetch", "system info, Subham edition"], ["ls projects", "then cat klarifai"], ["git log", "career history"], ["kubectl get pods", "skills, running in production"],
      ["terraform apply", "provision Subham on your team"], ["break prod", "kill a pod in the live simulation"], ["xray", "show how this page is built"], ["time 18:30", "set the sky to any hour"], ["timelapse", "play 24 hours of sky"], ["download", "download my resume (PDF)"], ["loop, chaos, theme, contact, clear, exit", ""]
    ].map(([a, b]) => [C("", "  "), C("s", a.padEnd(18)), C("", " " + b)]), [C("d", "  …and a few you’ll have to guess. Tab completes, arrows recall.")]),
    whoami: () => print("subham sahu", "DevOps & GenAI engineer at Brandscapes Consultancy, Bhubaneswar, India.", "I build delivery pipelines, and the AI products that run through them."),
    neofetch: () => {
      const info = [[C("c", "subham"), C("", "@"), C("c", "ops")], [C("", "-------------")], ["OS", "Dev OS 2.0"], ["Role", "DevOps & GenAI Engineer"], ["Uptime", "2+ years in production"], ["Clouds", "Azure, AWS"], ["IaC", "Terraform"], ["CI/CD", "GitHub Actions, Jenkins, Argo CD"], ["AI", "LangGraph, Azure OpenAI, Gemini"], ["Frontend", "React (this page)"], ["Location", `Bhubaneswar, IN (${istTime()})`]]
        .map(x => (typeof x[0] === "string" ? [C("s", x[0]), C("", ": " + x[1])] : x));
      print(...info.map((l, i) => [C("c", (WHEEL[i] || "                    ") + "  "), ...l]));
    },
    ls: a => print(a[0] && a[0].startsWith("projects") ? [C("s", Object.keys(PROJECTS).join("   "))] : [C("s", "projects/"), C("", "   resume.txt   contact.txt   .secrets")]),
    cat: a => {
      const f = (a[0] || "").replace(/^projects\//, "").replace(/\.txt$/, "");
      if (!f) return print("usage: cat <file>. Try cat resume.txt or cat klarifai");
      if (f === ".secrets") return print([C("r", "cat: .secrets: Permission denied")], [C("d", "Secrets live in Secrets Manager and Key Vault, never in files.")]);
      if (f === "resume") return print(...resume.chunks.slice(0, 3).map(c => c.text));
      if (f === "contact") return CMDS.contact();
      const p = PROJECTS[f]; if (!p) return print([C("r", `cat: ${f}: No such file.`), C("", " Try ls projects")]);
      print([C("c", p[0])], p[1]);
    },
    "git log": () => print(
      [C("c", "commit a7f3c21"), C("", " (HEAD -> main, Brandscapes, Oct 2024 to now)")], "    feat(genai): Klarifai Notebook, agentic RAG, parsing costs -70%", " ",
      [C("c", "commit 5e09d4b")], "    ci(azure): Coca-Cola RCG pipelines, release lead time < 30 min", " ",
      [C("c", "commit 3b8812e")], "    infra(terraform): VISA automation, full stack from one apply", " ",
      [C("c", "commit 2c41f90")], "    feat(aws): MarinkAI from zero, zero-touch deploys, no secrets in code", " ",
      [C("c", "commit 1d2a6ff"), C("", " (tag: B.Tech, 2020–2024)")], "    chore: CSE at Siksha ’O’ Anusandhan University, CGPA 8.54"),
    "kubectl get pods": () => print([C("d", "NAME                          READY   STATUS    RESTARTS   AGE")], ...PODS.map(p => [C("", (p + "-" + Math.random().toString(36).slice(2, 7)).padEnd(30)), C("s", "1/1     Running"), C("", "   0          2y")])),
    "terraform apply": () => print([C("d", "Plan: 1 to add, 0 to change, 0 to destroy.")], "engineer.subham: Creating...", [C("s", "engineer.subham: Creation complete after 2y [id=devops-genai]")], " ", [C("s", "Apply complete! Resources: 1 added.")], "Outputs:", `  email = "${EMAIL}"`, `  phone = "${resume.phone}"`),
    "sudo hire subham": () => { print("[sudo] password for recruiter: ********", [C("s", "Access granted. Excellent decision.")]); later(() => bus.emit("hire"), 900); },
    "break prod": () => { print([C("r", "kubectl delete pod web-??? --force")], "Taking you to production. Watch it heal."); later(() => { scrollToId("prod"); setTimeout(() => bus.emit("sim:kill"), reduceMotion ? 0 : 700); }); },
    xray: () => { print("X-ray mode toggled. Every section now shows its React component."); later(() => bus.emit("xray"), 300); },
    time: a => {
      if (!a[0]) return print("usage: time 18:30, or time now");
      if (a[0] === "now") { clock.goLive(); return print("Back to the live sky."); }
      const m = a[0].match(/^(\d{1,2})(?::(\d{2}))?$/); if (!m || +m[1] > 23) return print([C("r", "time: use 24-hour HH:MM, like 05:45")]);
      clock.travel(+m[1] * 60 + (+m[2] || 0)); print(`Sky set to ${a[0]} over Bhubaneswar.`); later(() => scrollToId("top"), 500);
    },
    timelapse: () => { print("Playing 24 hours over Bhubaneswar."); later(() => { scrollToId("top"); clock.playDay(); }); },
    download: () => { const a = document.createElement("a"); a.href = RESUME_PDF; a.download = RESUME_FILE; document.body.appendChild(a); a.click(); a.remove(); print("Downloading " + RESUME_FILE + " ..."); },
    contact: () => print(`email  ${EMAIL}`, `phone  ${resume.phone}`, "where  Bhubaneswar, Odisha, India", `linkedin  ${PROFILE_LINKS.linkedin}`, `github  ${PROFILE_LINKS.github}`),
    loop: () => { print("Running the DevOps loop."); later(() => bus.emit("wheel:loop")); },
    chaos: () => { print("Releasing the chaos monkey."); later(() => bus.emit("chaos")); },
    theme: () => { bus.emit("theme"); print("Theme switched."); },
    date: () => print(new Date().toString()),
    uptime: () => print("up 2+ years, load average: shipping, shipping, shipping"),
    ping: a => print(`PING ${a[0] || "subham"}: 56 data bytes`, `64 bytes from ${a[0] || "subham"}: time=0.3 ms`, [C("s", `${a[0] || "subham"} is up and replies to email fast.`)]),
    echo: a => print(a.join(" ")),
    history: () => print(...hist.current.map((c, i) => String(i + 1).padStart(4) + "  " + c)),
    pwd: () => print("/home/subham/ops"),
    cd: () => print("You’re already where you need to be."),
    vim: () => print("To exit vim, type :q!, close the laptop, and move to a new city."),
    rm: a => print(...(a.join(" ").includes("-rf") ? [[C("r", "rm: permission denied")], "RBAC here is least privilege. Nice try though."] : ["rm: nothing to remove."])),
    sudo: () => print("subham is not in the sudoers file. This incident will be reported. Try sudo hire subham."),
    coffee: () => print("Brewing ☕ … mostly chai, honestly. It’s Odisha."),
    clear: () => setLines([]),
    exit: () => { print("logout"); setTimeout(close, 80); }
  };
  const NAMES = Object.keys(CMDS).concat(["ls projects", "cat klarifai", "cat resume.txt", "ask "]);

  function run(raw) {
    const line = raw.trim();
    print([C("s", "subham@ops:~$ "), C("", line)]);
    if (!line) return;
    hist.current.push(line); hIdx.current = hist.current.length;
    const lower = line.toLowerCase().replace(/\s+/g, " ");
    if (lower.startsWith("ask ")) return askRag(line.slice(4));
    if (lower === "ask") return print("usage: ask <question>, e.g. ask what did he build for VISA?");
    for (const k of ["git log", "kubectl get pods", "terraform apply", "sudo hire subham", "break prod"]) if (lower === k || lower.startsWith(k + " ")) return CMDS[k]([]);
    if (lower === "sudo hire-subham") return CMDS["sudo hire subham"]();
    const [c, ...a] = line.split(/\s+/); const fn = CMDS[c.toLowerCase()];
    if (fn) fn(a); else print([C("r", `command not found: ${c}`), C("", ". Type help, or ask a question with ask <question>.")]);
  }
  const onKey = e => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowUp") { e.preventDefault(); if (hIdx.current > 0) { hIdx.current--; setVal(hist.current[hIdx.current]); } }
    else if (e.key === "ArrowDown") { e.preventDefault(); if (hIdx.current < hist.current.length - 1) { hIdx.current++; setVal(hist.current[hIdx.current]); } else { hIdx.current = hist.current.length; setVal(""); } }
    else if (e.key === "Tab") { e.preventDefault(); const v = val.toLowerCase(); if (!v) return; const m = NAMES.filter(n => n.startsWith(v)); if (m.length === 1) setVal(m[0]); else if (m.length > 1) print([C("d", m.join("   "))]); }
  };
  if (!open) return null;
  return (
    <div className={"term-back" + (closing ? " closing" : "")} onClick={e => e.target === e.currentTarget && close()}>
      <div className="term" role="dialog" aria-modal="true" aria-label="Terminal">
        <div className="term-bar"><i /><i /><i /><span>subham@ops: ~</span><button type="button" onClick={close}>esc</button></div>
        <div className="term-out" ref={outRef} aria-live="polite">{lines.map((l, i) => <div key={i}>{l.map((s, j) => <span key={j} className={s.cls}>{s.t}</span>)}{!l.length || (l.length === 1 && !l[0].t) ? "\u00a0" : null}</div>)}</div>
        <form className="term-in" autoComplete="off" onSubmit={e => { e.preventDefault(); run(val); setVal(""); }}>
          <label htmlFor="termInput">subham@ops:~$</label>
          <input id="termInput" ref={inRef} value={val} onChange={e => setVal(e.target.value)} onKeyDown={onKey} spellCheck={false} autoCapitalize="off" aria-label="Terminal command" />
        </form>
      </div>
    </div>
  );
}
