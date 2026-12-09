// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NumberTicker } from "./number-ticker";

// jsdom has no matchMedia; this one says "reduce motion" or not.
function motion(reduce: boolean) {
  window.matchMedia = vi.fn().mockReturnValue({ matches: reduce }) as never;
}

describe("NumberTicker", () => {
  it("shows the real value on first render (no count-up from 0)", () => {
    render(<NumberTicker value={12345} />);
    expect(screen.getByText("12,345")).toBeInTheDocument();
  });

  it("formats durations", () => {
    render(<NumberTicker value={151000} format="duration" />);
    expect(screen.getByText("2m 31s")).toBeInTheDocument();
  });

  it("jumps straight to a new value when the user asks for less motion", () => {
    motion(true);
    const { rerender } = render(<NumberTicker value={100} />);
    rerender(<NumberTicker value={2500} />);
    expect(screen.getByText("2,500")).toBeInTheDocument();
  });

  it("rolls to a new value", async () => {
    motion(false);
    // jsdom's animation frames use a different clock than performance.now();
    // this one passes the same clock, like a browser does.
    vi.stubGlobal("requestAnimationFrame", (step: FrameRequestCallback) =>
      setTimeout(() => step(performance.now()), 16),
    );
    const { rerender } = render(<NumberTicker value={0} />);
    rerender(<NumberTicker value={1000} />);
    // The roll takes 900ms of animation frames.
    await vi.waitFor(() => expect(screen.getByText("1,000")).toBeInTheDocument(), { timeout: 2000 });
    vi.unstubAllGlobals();
  });
});
