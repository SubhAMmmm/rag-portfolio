import React from "react";
import { createRoot } from "react-dom/client";
import "./lib/scroll.js";   // GSAP plugins + native scroll state, set up before the app mounts
// Safari gets a few cheaper paints (see html.safari in styles.css); Chrome-based browsers on iOS are WebKit too
if (/^((?!chrome|chromium|android|crios|fxios|edgios|edg\/).)*safari/i.test(navigator.userAgent) || /iP(hone|ad|od)/.test(navigator.userAgent)) document.documentElement.classList.add("safari");
import App from "./App.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(<App />);
// no CSS transitions until the first frames have painted: Safari otherwise animates freshly rendered elements from
// their default colours (e.g. the resume button flashed link-blue on every refresh)
requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => document.documentElement.classList.remove("preload"), 60)));
