import { useEffect, useState } from "react";

/** Resolves a claude.ai runtime capability, or null when the page runs elsewhere. */
export function useCapability(name) {
  const [cap, setCap] = useState(null);
  useEffect(() => {
    let alive = true;
    const c = typeof window !== "undefined" ? window.claude : null;
    if (!c || typeof c.use !== "function") return;
    c.use(name).then(v => { if (alive) setCap(v || null); }).catch(() => {});
    return () => { alive = false; };
  }, [name]);
  return cap;
}
