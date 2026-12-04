"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  buildAgentNodes,
  edgeInto,
  focusNode,
  reviseLoop,
  type AgentNode,
  type EdgeState,
  type NodeState,
} from "@/lib/agent-graph";
import {
  AGENT_LABELS,
  AGENT_ROLES,
  formatDuration,
  isActive,
  type AgentName,
  type RunStatus,
  type GraphStep,
} from "@/lib/runs";
import { currentPhase, liveLines } from "@/lib/live-view";
import { AgentIcon, ChevronRightIcon, LoopIcon } from "./icons";
import { StatusBadge } from "./status-badge";
import { BorderBeam, cardClass } from "./ui";
import { useLiveRun } from "./use-live-run";

// The agents as linked nodes. Below xl they stack top to bottom; wide
// screens (xl) put them in one row. On phones (below md) each node's details
// fold behind a dropdown. Click a node to show it in the console below.
// While the run is active, what each agent generates streams in live.
export function AgentGraph({
  runId,
  steps,
  runStatus,
}: {
  runId: string;
  steps: GraphStep[];
  runStatus: RunStatus;
}) {
  const [picked, setPicked] = useState<AgentName | null>(null);
  const liveText = useLiveRun(runId, isActive(runStatus));
  const nodes = buildAgentNodes(steps, runStatus);
  const loop = reviseLoop(nodes);
  // Follow the working agent until the user picks one.
  const selected =
    nodes.find((node) => node.agent === picked) ?? focusNode(nodes);

  // The newest text: from Realtime if it has sent some, else from the server.
  const textOf = ({ latest }: AgentNode) =>
    latest ? (liveText[latest.id] ?? latest.live_text) : "";

  return (
    <div className="space-y-4">
      {/* grid-cols-1, not the default: an implicit column grows to fit its
          widest line (a long one-line summary), which pushed the cards past
          the edge of the screen. grid-cols-1 is minmax(0, 1fr), so the column
          stays the width of the screen and long lines end in "…". */}
      <ol className="grid grid-cols-1 gap-y-10 xl:grid-cols-4 xl:gap-x-12">
        {nodes.map((node, index) => (
          <li key={node.agent} className="relative min-w-0">
            {index > 0 && <Connector state={edgeInto(node)} />}
            {node.agent === "fact_checker" && loop.count > 0 && (
              <LoopBadge count={loop.count} active={loop.active} />
            )}
            <NodeCard
              node={node}
              text={textOf(node)}
              selected={node.agent === selected.agent}
              onSelect={() => setPicked(node.agent)}
            />
          </li>
        ))}
      </ol>
      {/* key: a new agent gets a fresh console, scrolled to its newest line. */}
      <Console key={selected.agent} node={selected} text={textOf(selected)} />
    </div>
  );
}

const EDGE_LINE: Record<EdgeState, string> = {
  pending: "bg-line",
  active: "bg-accent/40",
  done: "bg-accent-bright/50",
};

const EDGE_ARROW: Record<EdgeState, string> = {
  pending: "text-line-strong",
  active: "text-glow",
  done: "text-accent-bright/70",
};

// The line in the gap before a node, pointing into it. It sits on the
// centre of the node's icon: 16px padding + half of the 36px icon = 34px.
function Connector({ state }: { state: EdgeState }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute bottom-full left-8.5 h-10 w-px xl:top-8.5 xl:right-full xl:bottom-auto xl:left-auto xl:h-px xl:w-12 ${EDGE_LINE[state]}`}
    >
      {state === "active" && (
        <span className="absolute inset-0 flow-live-y xl:flow-live-x" />
      )}
      <ChevronRightIcon
        className={`absolute -bottom-2 left-1/2 size-3.5 -translate-x-1/2 rotate-90 xl:top-1/2 xl:-right-2 xl:bottom-auto xl:left-auto xl:translate-x-0 xl:-translate-y-1/2 xl:rotate-0 ${EDGE_ARROW[state]}`}
      />
    </span>
  );
}

// The revise loop: fact-checker back to writer. Sits in the gap between them.
function LoopBadge({ count, active }: { count: number; active: boolean }) {
  return (
    <span
      className={`absolute bottom-full left-[52px] mb-2.5 inline-flex items-center gap-1 rounded-full bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-300 ring-1 ring-amber-400/25 ring-inset xl:top-[48px] xl:bottom-auto xl:-left-6 xl:mb-0 xl:-translate-x-1/2 ${
        active ? "motion-safe:animate-pulse" : ""
      }`}
    >
      <LoopIcon className="size-3" />
      <span className="xl:sr-only">Revised</span> {count}×
    </span>
  );
}

const NODE_BORDER: Record<NodeState, string> = {
  waiting: "border-dashed border-line opacity-70",
  skipped: "border-dashed border-line opacity-50",
  running: "border-accent/50 shadow-[0_0_40px_-12px_rgb(31_107_255/0.9)]",
  completed: "border-line",
  failed: "border-red-400/40",
};

const ICON_TILE: Record<NodeState, string> = {
  waiting: "bg-panel-2 text-muted",
  skipped: "bg-panel-2 text-muted",
  running: "bg-accent text-white",
  completed: "bg-emerald-400/10 text-emerald-300",
  failed: "bg-red-400/10 text-red-300",
};

const STATE_LABEL: Record<NodeState, string> = {
  waiting: "Waiting",
  skipped: "Not run",
  running: "Working…",
  completed: "Done",
  failed: "Failed",
};

function NodeCard({
  node,
  text,
  selected,
  onSelect,
}: {
  node: AgentNode;
  text: string;
  selected: boolean;
  onSelect: () => void;
}) {
  const label = AGENT_LABELS[node.agent];
  // While working, say what it is doing now ("Searching the web: …").
  const phase = node.state === "running" ? currentPhase(text) : null;
  // Phones only: whether the details are unfolded.
  const [open, setOpen] = useState(false);
  const detailsId = useId();

  // Two buttons side by side, not one inside the other (that is not allowed
  // in HTML): the card selects the agent, the chevron folds its details.
  // The wrapper lifts on hover, so both move together. "spotlight" lights the
  // card under the pointer; the beam runs round the one that is working.
  return (
    <div className="relative transition-transform duration-150 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={`spotlight block w-full rounded-xl border bg-panel p-4 text-left transition-colors duration-150 hover:border-line-strong ${NODE_BORDER[node.state]} ${
          selected ? "ring-1 ring-accent-bright/50" : ""
        }`}
      >
        {node.state === "running" && <BorderBeam />}
        <NodeHeader node={node} phase={phase} />

        {/* On phones the details slide open and closed; from md up they are
            always shown. Height can't animate to "auto" in every browser,
            so this is a one-row grid whose row goes from 0fr (no height) to
            1fr (its full height); the inner span clips what doesn't fit yet.
            "invisible" (visibility) hides closed details from screen
            readers too. It is in the transition list, so it switches on at
            the start of opening and off at the end of closing. */}
        <span
          id={detailsId}
          className={`grid transition-[grid-template-rows,opacity,visibility] duration-200 ease-out md:visible md:grid-rows-[1fr] md:opacity-100 ${
            open
              ? "visible grid-rows-[1fr] opacity-100"
              : "invisible grid-rows-[0fr] opacity-0"
          }`}
        >
          <span className="min-h-0 overflow-hidden">
            <NodeDetails node={node} text={text} />
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={detailsId}
        aria-label={`${label} details`}
        className="absolute top-3 right-3 grid size-11 place-items-center rounded-lg text-muted transition-colors hover:bg-panel-2 hover:text-ink md:hidden"
      >
        <ChevronRightIcon
          className={`size-4 transition-transform duration-200 ease-out ${open ? "-rotate-90" : "rotate-90"}`}
        />
      </button>
    </div>
  );
}

// Icon, name and what the agent is doing. On phones it leaves room on the
// right for the dropdown button.
function NodeHeader({
  node,
  phase,
}: {
  node: AgentNode;
  phase: string | null;
}) {
  return (
    <span className="flex items-center gap-3 pr-12 md:pr-0">
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-lg ${ICON_TILE[node.state]}`}
      >
        <AgentIcon agent={node.agent} className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">
          {AGENT_LABELS[node.agent]}
        </span>
        <span
          className={`block truncate text-xs text-muted ${node.state === "running" ? "shimmer-text" : ""}`}
        >
          {phase
            ? `${phase === "Output" ? "Writing output" : phase}…`
            : STATE_LABEL[node.state]}
        </span>
      </span>
      {node.attempts > 1 && (
        <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-[11px] text-muted tabular-nums">
          ×{node.attempts}
        </span>
      )}
    </span>
  );
}

// What the agent produced: its small screen, then time and tokens.
function NodeDetails({ node, text }: { node: AgentNode; text: string }) {
  const { latest } = node;

  return (
    <>
      {/* A small screen. justify-end keeps the newest lines in view; while
          text streams, the mask fades out the line cut off at the top. */}
      <span
        className={`mt-3 flex h-[4.75rem] flex-col justify-end overflow-hidden rounded-lg border border-line bg-canvas/60 px-2.5 py-2 font-mono text-[11px] leading-5 text-muted ${
          node.state === "running" && text
            ? "mask-[linear-gradient(to_bottom,transparent,black_45%)]"
            : ""
        }`}
      >
        <ScreenText node={node} text={text} />
      </span>

      <span className="mt-3 flex min-h-4 gap-3 text-xs text-muted tabular-nums">
        {latest?.duration_ms != null && (
          <span>{formatDuration(latest.duration_ms)}</span>
        )}
        {latest && latest.status !== "running" && (
          <span>
            {(latest.input_tokens + latest.output_tokens).toLocaleString(
              "en-US",
            )}{" "}
            tokens
          </span>
        )}
      </span>
    </>
  );
}

// What a node's screen shows: the newest live text while working, a short
// summary once done.
function ScreenText({ node, text }: { node: AgentNode; text: string }) {
  if (node.state === "running") {
    if (!text) {
      return (
        <span className="block truncate text-ink/80">
          {AGENT_ROLES[node.agent]}
          <Caret />
        </span>
      );
    }
    // Only the last part: the screen shows about three lines anyway.
    return (
      <span className="block">
        <LiveLines text={text.slice(-360)} />
        <Caret />
      </span>
    );
  }
  if (!node.latest) {
    return (
      <span className="block">
        {node.state === "waiting" ? "Waiting for its turn" : "Not run"}
      </span>
    );
  }
  return <Summary step={node.latest} truncate />;
}

// The short summary of a finished step, one line each (made on the server).
function Summary({ step, truncate }: { step: GraphStep; truncate?: boolean }) {
  return step.summary.map((line, index) => (
    <span
      key={index}
      className={`block ${truncate ? "truncate" : "wrap-break-word"} ${step.status === "failed" ? "text-red-300" : ""}`}
    >
      <span className="text-accent-bright/70">›</span> {line}
    </span>
  ));
}

// Live text, line by line: headings in blue, thinking dimmer than output.
function LiveLines({ text }: { text: string }) {
  return liveLines(text).map((line, index) =>
    line.kind === "heading" ? (
      <span
        key={index}
        className="mt-2 block font-semibold text-accent-bright first:mt-0"
      >
        ▸ {line.text}
      </span>
    ) : (
      <span
        key={index}
        className={`block min-h-[1lh] wrap-break-word whitespace-pre-wrap ${
          line.kind === "thinking" ? "text-muted" : "text-ink/90"
        }`}
      >
        {line.text}
      </span>
    ),
  );
}

function Caret() {
  return (
    <span
      aria-hidden="true"
      className="ml-1 inline-block h-3 w-1.5 translate-y-0.5 bg-glow motion-safe:animate-pulse"
    />
  );
}

// Keeps a scroll box at its newest line as text arrives, unless the reader
// has scrolled up to read something (then it leaves them there).
function useStickToBottom(content: string) {
  const ref = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    const box = ref.current;
    if (box && stick.current) box.scrollTop = box.scrollHeight;
  }, [content]);

  function onScroll() {
    const box = ref.current;
    if (box) {
      stick.current = box.scrollHeight - box.scrollTop - box.clientHeight < 32;
    }
  }

  return { ref, onScroll };
}

// The selected agent in full: everything it generated, live while it works.
function Console({ node, text }: { node: AgentNode; text: string }) {
  const { latest } = node;
  const label = AGENT_LABELS[node.agent];
  const { ref: logRef, onScroll } = useStickToBottom(text);

  return (
    <section
      aria-label={`${label} output`}
      className={`${cardClass} overflow-hidden`}
    >
      <header className="flex items-center gap-3 border-b border-line px-4 py-2.5">
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-line-strong" />
          <span className="size-2.5 rounded-full bg-line-strong" />
          <span className="size-2.5 rounded-full bg-line-strong" />
        </span>
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">
          {node.agent}
          {latest && latest.attempt > 1 && ` · attempt ${latest.attempt}`}
        </span>
        {latest && <StatusBadge status={latest.status} />}
      </header>

      {latest && latest.status !== "running" && (
        <div className="border-b border-line px-4 py-3 font-mono text-xs leading-relaxed text-ink/90">
          <Summary step={latest} />
        </div>
      )}

      {/* tabIndex: a scroll box must be reachable by keyboard to scroll it. */}
      <div
        ref={logRef}
        onScroll={onScroll}
        tabIndex={0}
        aria-label={`${label} live log`}
        className="max-h-96 min-h-32 overflow-y-auto p-4 font-mono text-xs leading-relaxed"
      >
        {!latest ? (
          <p className="text-muted">{label} has not started yet.</p>
        ) : text ? (
          <>
            <LiveLines text={text} />
            {latest.status === "running" && <Caret />}
          </>
        ) : latest.status === "running" ? (
          <p className="text-ink/90">
            {AGENT_ROLES[node.agent]}
            <Caret />
          </p>
        ) : (
          <p className="text-muted">
            No live log for this step. See Activity below for its full output.
          </p>
        )}
      </div>
    </section>
  );
}
