// Which Claude model each choice means, and what it costs.
// Shared by the server, the browser and scripts: no server-only imports here.

// Users pick "opus" or "sonnet" per agent (lib/agent-settings.ts); the page
// shows them as "Better" and "Good". To move to a newer model, change the id
// here; saved choices keep working.
export const MODELS = {
  // The strongest model.
  opus: "claude-opus-5-5",
  // Faster and half the price.
  sonnet: "claude-sonnet-5-5",
} as const;

export type ModelChoice = keyof typeof MODELS;
export type Model = (typeof MODELS)[ModelChoice];

// US dollars per 1 million tokens (input, output). Cache reads cost less, so
// costs computed from these are an upper bound.
export const MODEL_PRICES: Record<Model, { input: number; output: number }> = {
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
};

// Upper-bound cost of one call. An unknown model (for example a refusal
// fallback) is priced like Opus, to stay on the safe side.
export function maxCost(
  model: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const price =
    MODEL_PRICES[model as Model] ?? MODEL_PRICES[MODELS.opus];
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
}
