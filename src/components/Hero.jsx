import React from "react";
import Wheel from "./Wheel.jsx";
import Sky, { heroVars } from "./Sky.jsx";
import SkyRail from "./SkyRail.jsx";
import HeroTiles from "./HeroTiles.jsx";
import { RESUME_PDF, RESUME_FILE } from "../lib/data.js";
import { useTime } from "../lib/time.jsx";
import { solarElevation } from "../lib/sun.js";

export default function Hero() {
  const { minutes } = useTime();
  const e = solarElevation(minutes);
  return (
    <section className={"hero" + (e < 3 ? " is-dark" : " is-light")} style={heroVars(e)} data-component="Hero">
      <Sky />
      <SkyRail />
      <div className="wrap">
        <div className="hero-copy">
          <h1 className="name"><span>Subham</span><span>Sahu</span></h1>
          <p className="role">I build delivery pipelines, and the AI products that run through them.</p>
          <p className="intro">DevOps and GenAI engineer with 2+ years of shipping Azure and AWS infrastructure, CI/CD, and agentic RAG platforms used by Coca-Cola, VISA, and Johnson & Johnson.</p>
          <div className="hero-actions">
            <a className="btn btn-solid hb-ask" href="#ask">
              <span className="hb-label">Ask my resume anything</span>
              <span className="hb-dots" aria-hidden="true"><i /><i /><i /></span>
            </a>
            <a className="btn btn-ghost hb-chaos" href="#prod">
              <span className="hb-flask" aria-hidden="true">🧪<b /><b /><b /></span>
              <span className="hb-glitch" data-text="Enter the Chaos Lab">Enter the Chaos Lab</span>
            </a>
          </div>
          <HeroTiles />
        </div>
        <Wheel />
      </div>
    </section>
  );
}
