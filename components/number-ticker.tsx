"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { formatDuration } from "@/lib/runs";

const FORMATS = {
  number: (value: number) => Math.round(value).toLocaleString("en-US"),
  duration: (ms: number) => formatDuration(ms),
};

// A number that rolls to its new value when it changes, for stats that move
// while a run is live. Based on "Number Ticker" (Magic UI), without the
// animation library: requestAnimationFrame runs one step per screen frame.
// The page loads showing the real value (no count-up from 0), so the
// number is right before JavaScript runs and for screen readers.
export function NumberTicker({
  value,
  format = "number",
}: {
  value: number;
  format?: keyof typeof FORMATS;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  // React renders the first value once and never touches the text again;
  // the effect writes the rolling numbers straight into the element.
  const [first] = useState(() => FORMATS[format](value));

  // A layout effect runs before the browser paints, so the new value never
  // flashes before the roll starts.
  useLayoutEffect(() => {
    const element = ref.current;
    const from = shown.current;
    if (!element || from === value) return;
    const show = (current: number) => {
      shown.current = current;
      element.textContent = FORMATS[format](current);
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      show(value);
      return;
    }

    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      const eased = 1 - (1 - t) ** 3; // fast at first, slowing at the end
      show(from + (value - from) * eased);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    // A newer value mid-roll stops this one; the next roll starts from the
    // number on screen.
    return () => cancelAnimationFrame(frame);
  }, [value, format]);

  return (
    <span ref={ref} className="tabular-nums">
      {first}
    </span>
  );
}
