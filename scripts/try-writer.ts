// Runs the writer agent on a PRD file and prints the draft.
// Usage: npm run agent scripts/try-writer.ts fixtures/sample-prd.md
import { readFile } from "node:fs/promises";
import { runWriter } from "@/lib/agents/writer";

async function main() {
  const prdPath = process.argv[2];
  if (!prdPath) {
    throw new Error("Usage: npm run agent scripts/try-writer.ts <prd-file>");
  }

  const prdText = await readFile(prdPath, "utf8");
  const started = Date.now();
  const { data, usage, model } = await runWriter({ prdText });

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
