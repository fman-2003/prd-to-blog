"use client";

import { useEffect } from "react";

// Moves the light of every card with the "spotlight" class (app/globals.css)
// to the pointer. One listener for the whole app, so cards can stay server
// components and only need the class. Based on "Spotlight" by kevingirelli
// on 21st.dev, which put a listener on each card instead.
export function SpotlightTracker() {
  useEffect(() => {
    let frame = 0;

    function onMove(event: PointerEvent) {
      // Touch screens have no hover, so no light.
      if (event.pointerType === "touch") return;
      const card = (event.target as Element).closest<HTMLElement>(".spotlight");
      if (!card) return;
      // At most one update per screen frame.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = card.getBoundingClientRect();
        card.style.setProperty("--spot-x", `${event.clientX - box.left}px`);
        card.style.setProperty("--spot-y", `${event.clientY - box.top}px`);
      });
    }

    document.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
