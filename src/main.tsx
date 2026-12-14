import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "@brand.css"; // vite alias: yettel.css (VITE_BRAND=yettel) or sadrobot.css

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
