import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SKILLS } from "../lib/data.js";
import { bus, reduceMotion } from "../lib/ui.jsx";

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
  const outRef = useRef(null), segRef = useRef(null);
  const [ind, setInd] = useState(null);           // sliding pill under the active view button
  const [switched, setSwitched] = useState(false); // animate the views only after the visitor switches
  useLayoutEffect(() => {
    const place = () => { const b = segRef.current && segRef.current.querySelector('[aria-pressed="true"]'); if (b) setInd({ x: b.offsetLeft, w: b.offsetWidth }); };
    place();
    const ro = new ResizeObserver(place); ro.observe(segRef.current);
    return () => ro.disconnect();
  }, [view]);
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
          <div className={"tf" + (switched ? " enter" : "")} key="plan">
            <pre className="tf-out" ref={outRef} tabIndex={0}><Plan />{applied.map((l, i) => <React.Fragment key={i}>{"\n"}<span className={l.c || ""}>{l.t}</span></React.Fragment>)}</pre>
            <div className="tf-actions">
              <button className="btn btn-solid" type="button" onClick={apply} disabled={applying || applied.length > 0}>terraform apply</button>
              <span className="muted">{applied.length && !applying ? <>Provisioned. <a href="#contact">Get in touch</a> to put it to work.</> : "Apply to provision these skills on your team."}</span>
            </div>
          </div>
        ) : (
          <div className={"skills" + (switched ? " enter" : "")} key="list">
            {SKILLS.map((g, r) => <div className="skill-row" key={g.name} style={{ "--i": r }}><h3>{g.name}</h3><ul>{g.items.map((i, j) => <li key={i} style={{ "--j": j }}>{i}</li>)}</ul></div>)}
          </div>
        )}
      </div>
    </section>
  );
}
