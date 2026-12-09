// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { draft, failedCheck, research, step } from "@/test/fixtures";
import { RunList } from "./run-list";
import { RunTimeline } from "./run-timeline";
import { StatusBadge } from "./status-badge";

vi.mock("next/link", () => import("@/test/next-link"));

describe("RunList", () => {
  it("shows an empty state with a link to start a run", () => {
    render(<RunList runs={[]} />);
    expect(screen.getByRole("heading", { name: "No runs yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start a run" })).toHaveAttribute("href", "/");
  });

  it("links each run to its page with its status and date", () => {
    render(
      <RunList
        runs={[
          { id: "r1", prd_title: "Offline mode", status: "completed", created_at: "2026-03-05T14:07:00Z" },
          { id: "r2", prd_title: "Dark mode", status: "failed", created_at: "2026-03-04T09:00:00Z" },
        ]}
      />,
    );

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/runs/r1", "/runs/r2"]);
    expect(links[0]).toHaveTextContent("Offline mode");
    expect(links[0]).toHaveTextContent("completed");
    expect(links[0]).toHaveTextContent("Mar 5, 2026, 2:07 PM UTC");
    expect(links[1]).toHaveTextContent("failed");
  });
});

// The timeline's own rows (outputs inside them have lists of their own).
const timelineRows = () => Array.from(screen.getAllByRole("list")[0].children) as HTMLElement[];

describe("RunTimeline", () => {
  it("says it is waiting before any step starts", () => {
    render(<RunTimeline steps={[]} />);
    expect(screen.getByText("Waiting for the agents to start…")).toBeInTheDocument();
  });

  it("lists every attempt in order with time, tokens and status", () => {
    render(
      <RunTimeline
        steps={[
          step({ agent: "researcher", output: research, duration_ms: 42300 }),
          step({ agent: "writer", output: draft }),
          step({ agent: "writer", attempt: 2, status: "running", duration_ms: null }),
        ]}
      />,
    );

    const rows = timelineRows();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("Researcher");
    expect(rows[0]).toHaveTextContent("42.3s");
    expect(rows[0]).toHaveTextContent("150 tokens");
    expect(rows[2]).toHaveTextContent("Writer · attempt 2");
    expect(rows[2]).toHaveTextContent("running");
    expect(rows[2]).not.toHaveTextContent("tokens");
  });

  it("shows what each agent produced when a row is opened", async () => {
    render(
      <RunTimeline
        steps={[
          step({ agent: "researcher", output: research }),
          step({ agent: "writer", output: draft }),
          step({ agent: "fact_checker", output: failedCheck }),
          step({ agent: "style_editor", output: { ...draft, changes: ["Shorter intro"] } }),
        ]}
      />,
    );
    const [researcher, writer, checker, editor] = timelineRows();

    await userEvent.click(within(researcher).getByText("Researcher"));
    expect(researcher).toHaveTextContent("Most users open the app on the train. [S1]");
    expect(researcher).toHaveTextContent("2 sources found");
    expect(writer).toHaveTextContent("Draft “Work offline”, 9 words.");
    expect(checker).toHaveTextContent("Failed: 3 claims checked.");
    expect(checker).toHaveTextContent("unsupported: Saves 3 hours a day");
    expect(editor).toHaveTextContent("Shorter intro");
  });

  it("shows the error of a failed step", () => {
    render(<RunTimeline steps={[step({ status: "failed", output: { error: "Claude declined" } })]} />);
    expect(screen.getByText("Claude declined")).toBeInTheDocument();
  });

  it("copes with a failed step that has no saved error", () => {
    render(<RunTimeline steps={[step({ status: "failed", output: null })]} />);
    expect(screen.getByText("This step failed.")).toBeInTheDocument();
  });
});

describe("StatusBadge", () => {
  it.each(["queued", "running", "completed", "failed"] as const)("names the %s status", (status) => {
    render(<StatusBadge status={status} />);
    expect(screen.getByText(status)).toBeInTheDocument();
  });
});

beforeEach(() => vi.clearAllMocks());
