import { useEffect, useState } from "react";

// Same contract as sadrobot.eu/theme.js: localStorage "sadrobot-theme" = light | dark; without it the system setting applies.
// (cyber.sadrobot.eu is another origin, so the choice is not shared with sadrobot.eu.) public/theme-init.js applies it before first paint.
const KEY = "sadrobot-theme";
const root = document.documentElement;
const systemLight = () => !!window.matchMedia?.("(prefers-color-scheme: light)").matches;
const effective = (): "light" | "dark" => (root.dataset.theme as "light" | "dark" | undefined) || (systemLight() ? "light" : "dark");

export function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(effective);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: light)");
    const h = () => setTheme(effective());
    mq?.addEventListener?.("change", h);
    return () => mq?.removeEventListener?.("change", h);
  }, []);
  const toggle = () => {
    const next = effective() === "light" ? "dark" : "light";
    root.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
    setTheme(next);
  };
  return { theme, toggle };
}
