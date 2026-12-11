"use client";

import { useEffect, useState } from "react";
import { currentTheme, toggleTheme, type Theme } from "@/lib/theme";
import { Icon } from "./Icon";

export function ThemeToggle({ withLabel }: { withLabel?: boolean }) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    setTheme(currentTheme());
    const onChange = (event: Event) => setTheme((event as CustomEvent<Theme>).detail);
    window.addEventListener("tt-theme", onChange);
    return () => window.removeEventListener("tt-theme", onChange);
  }, []);

  const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button className={`btn ghost ${withLabel ? "" : "icon"}`} onClick={() => toggleTheme()} aria-label={label} title={label}>
      <Icon name={theme === "dark" ? "sun" : "moon"} size={18} />
      {withLabel ? (theme === "dark" ? "Light theme" : "Dark theme") : null}
    </button>
  );
}
