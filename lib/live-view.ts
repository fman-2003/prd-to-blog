import { LIVE_MARKER } from "./runs";

// Shared by the browser and the server: no server-only imports here.

export type LiveLine = {
  kind: "heading" | "thinking" | "output";
  text: string;
};

// Splits saved live text into lines for display. Lines after a "Thinking"
// heading are thinking; everything else is output. The output is JSON as
// Claude writes it, so escaped newlines and quotes become real ones.
export function liveLines(text: string): LiveLine[] {
  let kind: LiveLine["kind"] = "output";
  return text
    .replace(/\\n/g, "\n")
    .replace(/\\"/g, '"')
    .split("\n")
    .map((line) => {
      if (!line.startsWith(LIVE_MARKER)) return { kind, text: line };
      const heading = line.slice(LIVE_MARKER.length);
      kind = heading === "Thinking" ? "thinking" : "output";
      return { kind: "heading", text: heading };
    });
}

// The newest heading, e.g. "Thinking" or "Searching the web: offline sync".
export function currentPhase(text: string): string | null {
  return liveLines(text).findLast((line) => line.kind === "heading")?.text ?? null;
}
