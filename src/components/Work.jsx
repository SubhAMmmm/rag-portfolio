import React from "react";
import { WORK } from "../lib/data.js";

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
            <h3>Brandscapes Consultancy Pvt. Ltd.</h3>
            <p>DevOps & GenAI Engineer</p>
            <p>October 2024 to now</p>
            <span className="now"><i aria-hidden="true" />Current role</span>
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
