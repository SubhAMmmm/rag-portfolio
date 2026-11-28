import React from "react";
/* A carved band between sections, after the friezes that run around the Konark plinth */
export default function Frieze() {
  return (
    <div className="frieze" aria-hidden="true">
      <svg width="100%" height="34">
        <defs>
          <pattern id="friezeP" width="64" height="34" patternUnits="userSpaceOnUse">
            <g className="fz-wheel" transform="translate(16 17)">
              <circle r="11" /><circle r="3" className="fz-hub" />
              {[0, 45, 90, 135].map(a => <line key={a} x1="0" y1="-11" x2="0" y2="11" transform={`rotate(${a})`} />)}
            </g>
            <path className="fz-lotus" d="M48 8 L56 17 L48 26 L40 17 Z" />
            <circle className="fz-dot" cx="48" cy="17" r="2" />
          </pattern>
        </defs>
        <line x1="0" y1="1" x2="100%" y2="1" className="fz-rule" />
        <rect width="100%" height="34" fill="url(#friezeP)" />
        <line x1="0" y1="33" x2="100%" y2="33" className="fz-rule" />
      </svg>
    </div>
  );
}
