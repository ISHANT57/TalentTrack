"use client";

import { useEffect } from "react";

// Calls onEscape when Escape is pressed, unless a dialog or the command palette is open (they use Escape too).
export function useEscape(onEscape: () => void): void {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector(".overlay, .palette-overlay")) {
        onEscape();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onEscape]);
}
