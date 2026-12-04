// Runs the writer agent on a PRD file and prints the draft.
// Usage: npm run agent scripts/try-writer.ts fixtures/sample-prd.md
import { readFile } from "node:fs/promises";
import { DEFAULT_AGENT_SETTINGS } from "@/lib/agent-settings";
import { runWriter } from "@/lib/agents/writer";
import type { LiveSink } from "@/lib/ai/client";

async function main() {
  const prdPath = process.argv[2];
  if (!prdPath) {
    throw new Error("Usage: npm run agent scripts/try-writer.ts <prd-file>");
  }

  const prdText = await readFile(prdPath, "utf8");
  const started = Date.now();

  // Prints the thinking summary as it streams (the run page shows the same).
  // The output itself is printed once, in full, below.
  const live: LiveSink = {
    thinking: (text) => process.stdout.write(text),
    output: () => {},
    note: (line) => console.log(`\n▸ ${line}`),
  };
  console.log("▸ Thinking");
  const { data, usage, model } = await runWriter(
    { prdText },
    DEFAULT_AGENT_SETTINGS.writer,
    live,
  );
  console.log("\n");

  console.log(`# ${data.title}\n`);
  console.log(
    `> ${data.metaDescription} (${data.metaDescription.length} chars)\n`,
  );
  console.log(data.markdown);
  console.log("\n---");
  console.log(`model: ${model}`);
  console.log(`time: ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log(
    `tokens: ${usage.inputTokens} in (${usage.cacheReadTokens} cache read, ${usage.cacheWriteTokens} cache write), ${usage.outputTokens} out`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
