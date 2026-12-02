import React, { useLayoutEffect } from "react";
import Wheel from "./Wheel.jsx";
import Sky, { heroVars, skyColors } from "./Sky.jsx";
import SkyRail from "./SkyRail.jsx";
import HeroTiles from "./HeroTiles.jsx";
import { RESUME_PDF, RESUME_FILE } from "../lib/data.js";
import { useTime } from "../lib/time.jsx";
import { solarElevation } from "../lib/sun.js";

export default function Hero() {
  const { minutes } = useTime();
  const e = solarElevation(minutes);
  // share the sky's top colour with the navbar so the bar melts into the sky
  const zen = skyColors(e)[0];
  useLayoutEffect(() => { document.documentElement.style.setProperty("--hero-zen", zen); }, [zen]);
  // tell the navbar whether the sky behind it is dark, so its icons and links stay readable in either theme
  const skyDark = e < 3;
  useLayoutEffect(() => { document.documentElement.dataset.sky = skyDark ? "dark" : "light"; }, [skyDark]);   // before first paint: no colour swap after load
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
            <a className="btn btn-solid roll" href="#ask" aria-label="Ask my resume anything">
              <span className="roll-txt" aria-hidden="true"><span>Ask my resume anything</span><span>It answers in seconds →</span></span>
            </a>
            <a className="btn btn-ghost roll" href="#prod" aria-label="Enter the Chaos Lab">
              <span className="roll-txt" aria-hidden="true"><span>🧪 Enter the Chaos Lab</span><span>🎯 Take your best shot</span></span>
            </a>
          </div>
          <HeroTiles />
        </div>
        <Wheel />
      </div>
    </section>
  );
}
