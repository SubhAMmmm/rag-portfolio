import React from "react";
import { bus } from "../lib/ui.jsx";

/* Two quiet launchers under the main actions */
export default function HeroTiles() {
  return (
    <p className="minis" data-component="HeroTiles">
      <button type="button" className="mini-link" onClick={() => bus.emit("term:open")}>
        <span className="ml-term" aria-hidden="true">&gt;_</span>Open my terminal
      </button>
      <button type="button" className="mini-link" onClick={() => bus.emit("tldr:open")}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" className="m30-bg" /><circle cx="10" cy="10" r="8" className="m30-fg" /></svg>Read me in 30 seconds
      </button>
    </p>
  );
}
