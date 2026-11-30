import React from "react";
import { WORK } from "../lib/data.js";

const START = new Date(2024, 9, 1);   // October 2024
function tenure(now = new Date()) {
  const m = Math.max(0, (now.getFullYear() - START.getFullYear()) * 12 + now.getMonth() - START.getMonth());
  const y = Math.floor(m / 12), r = m % 12;
  return [y && `${y}y`, r && `${r}m`].filter(Boolean).join(" ") || "0m";
}

export default function Work() {
  return (
    <section className="section" id="work" data-component="Work">
      <div className="wrap">
        <div className="section-head">
          <h2>Work that shipped</h2>
          <p>Four platforms I built or brought to the cloud, from a multimodal RAG product to infrastructure that comes up from a single Terraform apply.</p>
        </div>
        <div className="work">
          <div className="employer">
            <div className="now-card">
              <div className="now-top">
                <span className="now-pill"><i aria-hidden="true" />Live · current role</span>
                <span className="now-up" title="Time in this role">up {tenure()}</span>
              </div>
              <h3>Brandscapes Consultancy Pvt. Ltd.</h3>
              <p className="now-title">DevOps & GenAI Engineer</p>
              <div className="now-track" aria-hidden="true"><span /></div>
              <div className="now-dates"><span>Oct 2024</span><span>present</span></div>
              <dl className="now-stats">
                <div><dt>{WORK.length}</dt><dd>platforms shipped</dd></div>
                <div><dt>{new Set(WORK.map(w => w.cloud)).size}</dt><dd>clouds</dd></div>
                <div><dt>3</dt><dd>global brands</dd></div>
              </dl>
            </div>
          </div>
          <ol className="releases">
            {WORK.map(w => (
              <li className="release" key={w.client}>
                <div className="client">{w.client}</div>
                <h4>{w.title}</h4>
                <p>{w.body}</p>
                <div className="outcome">{w.outcome}</div>
                <ul className="stack">{w.stack.map(s => <li key={s}>{s}</li>)}</ul>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
