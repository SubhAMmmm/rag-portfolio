/* The page fits a short desktop window the way the browser's own zoom would. A 1920x1080 screen at Windows' usual
   125% gives the browser a window ~1536x730 CSS px, a MacBook's ~1470x840: a CSS pixel is the same size on both
   screens, so the Windows window simply shows ~13% less of the page, and the hero no longer fits (it looked zoomed
   in; at the browser's 90% it looked right). On a desktop window shorter than REF the whole page is drawn smaller
   (CSS zoom on <html>), as if zoomed out to fit: at 730px tall that is 90%. Taller windows (the Mac), phones and
   tablets are untouched.

   CSS zoom is not quite the browser's zoom, and the page makes up the difference:
   - viewport units would shrink with the page: styles.css uses var(--vw1) and var(--vh1) instead of 1vw and 1vh,
     set here to a hundredth of the window in the page's own px
   - the window's own measures (getBoundingClientRect, clientX, innerWidth, scrollY) are in screen px, the page's
     styles (and offsetWidth, getComputedStyle, scrollHeight) in its own px: toCss() turns the one into the other,
     wherever a measure is written back into a style
   Only in Chromium browsers (Chrome, Edge, Brave, Opera: the ones with navigator.userAgentData), whose zoom this was
   checked against (Windows at 90% browser zoom and this at 100% draw the same page); Safari's zoom is the old
   non-standard kind, and Firefox's wasn't checked. */
const REF = 810, MIN = .8;
let z = 1;
export const pageZoom = () => z;
export const toCss = v => v / z;     // screen px -> the page's own px
export const toScreen = v => v * z;  // the page's own px -> screen px

const apply = () => {
  const root = document.documentElement;
  const desk = "userAgentData" in navigator && matchMedia("(hover: hover) and (pointer: fine)").matches && innerWidth >= 1100;
  z = desk ? Math.max(MIN, Math.min(1, Math.round(innerHeight / REF * 100) / 100)) : 1;
  if (z < 1) {
    root.style.zoom = String(z);
    root.style.setProperty("--vw1", (innerWidth / z / 100).toFixed(3) + "px");
    root.style.setProperty("--vh1", (innerHeight / z / 100).toFixed(3) + "px");
  } else {
    root.style.zoom = "";
    root.style.removeProperty("--vw1"); root.style.removeProperty("--vh1");
  }
};
if (typeof window !== "undefined") {
  if (/^((?!chrome|chromium|android|crios|fxios|edgios|edg\/).)*safari/i.test(navigator.userAgent) || /iP(hone|ad|od)/.test(navigator.userAgent)) document.documentElement.classList.add("safari");
  apply();
  // (before ScrollTrigger's own resize handler, registered later: it re-measures with the new zoom in place)
  addEventListener("resize", apply);
}
