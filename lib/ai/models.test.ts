import { describe, expect, it } from "vitest";
import { maxCost, MODEL_PRICES, MODELS } from "./models";

describe("maxCost", () => {
  it("prices tokens per million", () => {
    // Sonnet: $2 in, $10 out per million tokens.
    expect(maxCost(MODELS.sonnet, 1_000_000, 1_000_000)).toBe(12);
    expect(maxCost(MODELS.opus, 500_000, 0)).toBe(2);
  });

  it("prices an unknown model like Opus, to stay on the safe side", () => {
    expect(maxCost("some-fallback-model", 1_000_000, 0)).toBe(MODEL_PRICES[MODELS.opus].input);
  });

  it("has a price for every model", () => {
    for (const model of Object.values(MODELS)) expect(MODEL_PRICES[model]).toBeDefined();
  });
});
