import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(<App />);
// no CSS transitions until the first frames have painted: Safari otherwise animates freshly rendered elements from
// their default colours (e.g. the resume button flashed link-blue on every refresh)
requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => document.documentElement.classList.remove("preload"), 60)));
