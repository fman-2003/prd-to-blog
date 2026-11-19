// Which Claude model each job uses, and what it costs.
// Shared by the server and scripts: no server-only imports here.

export const MODELS = {
  // The accuracy gate (fact-checker): the strongest model.
  strong: "claude-opus-5-5",
  // Everything else: half the price.
  fast: "claude-sonnet-5-5",
} as const;

export type Model = (typeof MODELS)[keyof typeof MODELS];

// US dollars per 1 million tokens (input, output). Cache reads cost less, so
// costs computed from these are an upper bound.
export const MODEL_PRICES: Record<Model, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
};

// Upper-bound cost of one call. An unknown model (for example a refusal
// fallback) is priced like the strong model, to stay on the safe side.
export function maxCost(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const price =
    MODEL_PRICES[model as Model] ?? MODEL_PRICES[MODELS.strong];
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
}
