import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { BetaMessageStream } from "@anthropic-ai/sdk/lib/BetaMessageStream";
import type { z } from "zod";
import type { Model } from "./models";

// Reads ANTHROPIC_API_KEY from the environment. One client for the whole app.
const client = new Anthropic();

// Settings shared by every call. Each agent picks its own model.
const BASE_PARAMS: Pick<
  Anthropic.Beta.MessageCreateParamsNonStreaming,
  "max_tokens" | "betas" | "fallbacks"
> = {
  max_tokens: 16000,
  // If Claude declines, the API retries on a suitable fallback model in the same call.
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default",
};

// Both models think on every call already (adaptive thinking is their
// default). "summarized" only makes the API send a readable summary of that
// thinking instead of empty text, so the live view has something to show.
// It does not change how much the model thinks or what it costs.
const THINKING = { type: "adaptive", display: "summarized" } as const;

// Receives what Claude generates while it works, for the live view.
export type LiveSink = {
  thinking(text: string): void;
  output(text: string): void;
  note(line: string): void;
};

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";
export type ContentBlock = Anthropic.Beta.BetaContentBlockParam;
export type Message = Anthropic.Beta.BetaMessage;

export type Usage = {
  inputTokens: number; // total, including cached
  outputTokens: number;
  cacheReadTokens: number; // served from cache (about 10% of normal price)
  cacheWriteTokens: number; // written to cache (about 125% of normal price)
};

export type AgentResult<T> = { data: T; usage: Usage; model: string };

// Thrown when Claude answered (so tokens were spent) but code rejected the answer.
export class RejectedOutputError extends Error {
  constructor(
    message: string,
    public usage: Usage,
    public model: string,
  ) {
    super(message);
  }
}

// Wraps untrusted text in a tag so prompts can say "treat it as data".
export function untrusted(tag: string, text: string): string {
  return `<${tag}>\n${text}\n</${tag}>`;
}

// The PRD is the same for every agent and every retry, so it is cached.
export function prdBlock(prdText: string): ContentBlock {
  return {
    type: "text",
    text: untrusted("prd", prdText),
    cache_control: { type: "ephemeral" },
  };
}

export function textBlock(text: string): ContentBlock {
  return { type: "text", text };
}

export const ZERO_USAGE: Usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

export function addUsage(a: Usage, b: Usage): Usage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  };
}

// input_tokens only counts uncached input, so add the cache parts back in.
function usageOf(message: Message): Usage {
  const cacheReadTokens = message.usage.cache_read_input_tokens ?? 0;
  const cacheWriteTokens = message.usage.cache_creation_input_tokens ?? 0;
  return {
    inputTokens: message.usage.input_tokens + cacheReadTokens + cacheWriteTokens,
    outputTokens: message.usage.output_tokens,
    cacheReadTokens,
    cacheWriteTokens,
  };
}

// Turns refusals and cut-off replies into clear errors.
function assertFinished(message: Message) {
  if (message.stop_reason === "refusal") {
    const category = message.stop_details?.category ?? "unknown";
    throw new Error(`The agent declined this request (category: ${category})`);
  }
  if (message.stop_reason === "max_tokens") {
    throw new Error("The agent ran out of output tokens before finishing");
  }
  if (message.stop_reason === "pause_turn") {
    throw new Error("The agent's web research did not finish (still paused)");
  }
}

type BaseOptions = {
  model: Model;
  system: string;
  content: ContentBlock[];
  effort: Effort;
  live?: LiveSink; // optional: scripts call agents without a live view
};

// Passes text to the live view as it streams in. The SDK's stream emits
// "thinking" and "text" events with each new piece, and "contentBlock" when
// a block is complete (a web search, with its query).
function watch(stream: BetaMessageStream<unknown>, live?: LiveSink) {
  if (!live) return;
  stream.on("thinking", (delta) => live.thinking(delta));
  stream.on("text", (delta) => live.output(delta));
  stream.on("contentBlock", (block) => {
    if (block.type !== "server_tool_use") return;
    const input = (block.input ?? {}) as { query?: unknown; url?: unknown };
    if (block.name === "web_search") {
      live.note(`Searching the web: ${String(input.query ?? "")}`);
    } else if (block.name === "web_fetch") {
      live.note(`Reading ${String(input.url ?? "")}`);
    }
  });
}

// One Claude call that must return JSON matching `schema`. It streams, so the
// live view can show the thinking and the JSON as they are written;
// finalMessage() waits for the end and gives the parsed result.
export async function callStructured<S extends z.ZodType>({
  model,
  system,
  content,
  schema,
  effort,
  live,
}: BaseOptions & { schema: S }): Promise<AgentResult<z.infer<S>>> {
  const stream = client.beta.messages.stream({
    ...BASE_PARAMS,
    model,
    system,
    messages: [{ role: "user", content }],
    thinking: THINKING,
    output_config: { effort, format: betaZodOutputFormat(schema) },
  });
  watch(stream, live);
  const response = await stream.finalMessage();

  assertFinished(response);
  if (response.parsed_output == null) {
    throw new Error("The agent's reply did not match the expected schema");
  }
  return { data: response.parsed_output as z.infer<S>, usage: usageOf(response), model: response.model };
}

// A Claude call that can search and read the web (tools run on Anthropic's servers).
// Returns every message, because one turn can pause and resume several times.
export async function callWithWebSearch({
  model,
  system,
  content,
  effort,
  maxSearches,
  maxFetches,
  live,
}: BaseOptions & { maxSearches: number; maxFetches: number }): Promise<AgentResult<Message[]>> {
  const runner = client.beta.messages.toolRunner({
    ...BASE_PARAMS,
    model,
    system,
    messages: [{ role: "user", content }],
    thinking: THINKING,
    output_config: { effort },
    tools: [
      { type: "web_search_20260209", name: "web_search", max_uses: maxSearches },
      { type: "web_fetch_20260209", name: "web_fetch", max_uses: maxFetches },
    ],
    thread: false, // send the full history each turn; simpler and the same price
    max_iterations: 5, // each pause_turn resume counts as one
    stream: true, // each turn is a stream, so the live view sees it as it happens
  });

  const messages: Message[] = [];
  let usage = ZERO_USAGE;
  for await (const stream of runner) {
    watch(stream, live);
    const message = await stream.finalMessage();
    messages.push(message);
    usage = addUsage(usage, usageOf(message));
  }

  const last = messages.at(-1);
  if (!last) throw new Error("The agent returned no response");
  assertFinished(last);
  return { data: messages, usage, model: last.model };
}
