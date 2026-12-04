import "server-only";
import type { LiveSink } from "@/lib/ai/client";
import { LIVE_MARKER as MARKER } from "@/lib/runs";

// The live view keeps the newest part of the text (the column allows 20,000).
export const LIVE_TEXT_MAX = 20_000;
// At most one save per interval: often enough to look live, rare enough to
// keep Postgres and Realtime calm (about one row update a second).
export const FLUSH_MS = 800;

type Mode = "thinking" | "output" | null;

// Collects what an agent generates and saves it, throttled. A failed save is
// logged and skipped: the live view must never break a run.
export class LiveText implements LiveSink {
  private text = "";
  private mode: Mode = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private saving: Promise<void> = Promise.resolve();
  private dirty = false;

  constructor(private save: (text: string) => Promise<void>) {}

  thinking(delta: string) {
    this.append("thinking", delta);
  }

  output(delta: string) {
    this.append("output", delta);
  }

  note(line: string) {
    this.mode = null; // the next thinking or output gets a fresh heading
    this.heading(line);
  }

  // Saves what is left and waits for every save to finish.
  async close() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    await this.flush();
  }

  private append(mode: "thinking" | "output", delta: string) {
    if (this.mode !== mode) {
      this.mode = mode;
      this.heading(mode === "thinking" ? "Thinking" : "Output");
    }
    this.add(delta);
  }

  // A heading line with a blank line before it (extra blank lines are
  // collapsed when saving).
  private heading(label: string) {
    this.add(`\n\n${MARKER}${label}\n`);
  }

  private add(text: string) {
    this.text = (this.text + text).slice(-LIVE_TEXT_MAX);
    this.dirty = true;
    this.timer ??= setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, FLUSH_MS);
  }

  // Saves are chained, so they run one at a time and in order.
  private flush(): Promise<void> {
    this.saving = this.saving.then(async () => {
      if (!this.dirty) return;
      this.dirty = false;
      try {
        await this.save(this.text.replace(/\n{3,}/g, "\n\n").trim());
      } catch (error) {
        console.error("Could not save live text", error);
      }
    });
    return this.saving;
  }
}
