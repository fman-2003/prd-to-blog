// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { graphStep } from "@/test/fixtures";
import { AgentGraph } from "./agent-graph";

// Realtime is faked: the test decides what live text has "arrived".
const mocks = vi.hoisted(() => ({ liveText: {} as Record<string, string>, useLiveRun: vi.fn() }));
vi.mock("./use-live-run", () => ({
  useLiveRun: (...args: unknown[]) => {
    mocks.useLiveRun(...args);
    return mocks.liveText;
  },
}));

// The card button of one agent (its name is the agent label plus its state).
const card = (label: string) =>
  screen.getAllByRole("button", { pressed: false }).concat(screen.getAllByRole("button", { pressed: true }))
    .find((button) => button.textContent?.startsWith(label))!;
const consoleOf = (label: string) => screen.getByRole("region", { name: `${label} output` });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.liveText = {};
});

describe("AgentGraph", () => {
  it("shows every agent waiting while a queued run has no steps", () => {
    render(<AgentGraph runId="r1" steps={[]} runStatus="queued" />);

    for (const label of ["Researcher", "Writer", "Fact-checker", "Style editor"]) {
      expect(card(label)).toHaveTextContent("Waiting");
    }
    expect(consoleOf("Researcher")).toHaveTextContent("Researcher has not started yet.");
    expect(mocks.useLiveRun).toHaveBeenCalledWith("r1", true);
  });

  it("marks agents that never ran in a finished run as not run", () => {
    render(<AgentGraph runId="r1" steps={[graphStep({ agent: "researcher", status: "failed", summary: ["boom"] })]} runStatus="failed" />);

    expect(card("Researcher")).toHaveTextContent("Failed");
    expect(card("Writer")).toHaveTextContent("Not run");
    expect(mocks.useLiveRun).toHaveBeenCalledWith("r1", false);
  });

  it("follows the working agent and shows what it is doing now", () => {
    const steps = [
      graphStep({ id: "s1", agent: "researcher", summary: ["3 sources found"] }),
      graphStep({ id: "s2", agent: "writer", status: "running", live_text: "▸ Thinking\nPlanning the intro" }),
    ];
    render(<AgentGraph runId="r1" steps={steps} runStatus="running" />);

    expect(card("Writer")).toHaveAttribute("aria-pressed", "true");
    expect(card("Writer")).toHaveTextContent("Thinking…");
    expect(consoleOf("Writer")).toHaveTextContent("Planning the intro");
    expect(card("Researcher")).toHaveTextContent("3 sources found");
  });

  it("shows live text from Realtime over the text the page loaded with", () => {
    mocks.liveText = { s2: "▸ Output\nNewest words" };
    const steps = [graphStep({ id: "s2", agent: "writer", status: "running", live_text: "▸ Output\nOld words" })];
    render(<AgentGraph runId="r1" steps={steps} runStatus="running" />);

    expect(consoleOf("Writer")).toHaveTextContent("Newest words");
    expect(consoleOf("Writer")).not.toHaveTextContent("Old words");
    expect(card("Writer")).toHaveTextContent("Writing output…");
  });

  it("shows another agent in the console when its card is clicked", async () => {
    const steps = [
      graphStep({ id: "s1", agent: "researcher", summary: ["3 sources found"], live_text: "▸ Output\nNotes" }),
      graphStep({ id: "s2", agent: "writer", status: "running" }),
    ];
    render(<AgentGraph runId="r1" steps={steps} runStatus="running" />);

    await userEvent.click(card("Researcher"));

    expect(card("Researcher")).toHaveAttribute("aria-pressed", "true");
    const panel = consoleOf("Researcher");
    expect(panel).toHaveTextContent("3 sources found");
    expect(within(panel).getByLabelText("Researcher live log")).toHaveTextContent("Notes");
  });

  it("counts the revise loop and the writer's attempts", () => {
    const steps = [
      graphStep({ agent: "researcher" }),
      graphStep({ agent: "writer" }),
      graphStep({ agent: "fact_checker" }),
      graphStep({ agent: "writer", attempt: 2 }),
      graphStep({ agent: "fact_checker", attempt: 2 }),
      graphStep({ agent: "style_editor" }),
    ];
    render(<AgentGraph runId="r1" steps={steps} runStatus="completed" />);

    expect(screen.getByText(/Revised/).parentElement).toHaveTextContent("1×");
    expect(card("Writer")).toHaveTextContent("×2");
    expect(consoleOf("Style editor")).toBeInTheDocument();
  });

  it("explains when a finished step has no live log", () => {
    render(<AgentGraph runId="r1" steps={[graphStep({ agent: "researcher" })]} runStatus="completed" />);
    expect(consoleOf("Researcher")).toHaveTextContent("No live log for this step.");
  });

  it("folds and unfolds a node's details with its own button", async () => {
    render(<AgentGraph runId="r1" steps={[]} runStatus="queued" />);
    const toggle = screen.getByRole("button", { name: "Writer details" });

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });
});
