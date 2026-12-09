// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NavList, RecentRunLinks, SidebarFrame } from "./sidebar";

const mocks = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/link", () => import("@/test/next-link"));
vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));

beforeEach(() => {
  mocks.pathname = "/";
});

describe("NavList", () => {
  it.each([
    ["/", "New run"],
    ["/runs", "Runs"],
    ["/runs/abc", "Runs"],
    ["/agents", "Agents"],
  ])("marks the current page on %s", (path, label) => {
    render(<NavList current={path} />);
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent(label);
  });

  it("marks nothing while the URL is unknown", () => {
    render(<NavList current={null} />);
    expect(screen.queryByRole("link", { current: "page" })).toBeNull();
  });
});

describe("RecentRunLinks", () => {
  const runs = [
    { id: "r1", prd_title: "Offline mode", status: "running" as const, created_at: "" },
    { id: "r2", prd_title: "Dark mode", status: "completed" as const, created_at: "" },
  ];

  it("says when there are no runs", () => {
    render(<RecentRunLinks runs={[]} />);
    expect(screen.getByText("No runs yet.")).toBeInTheDocument();
  });

  it("links each run, names its status for screen readers and marks the open one", () => {
    mocks.pathname = "/runs/r2";
    render(<RecentRunLinks runs={runs} />);

    expect(screen.getByRole("link", { name: /Offline mode\s*\(running\)/ })).toHaveAttribute("href", "/runs/r1");
    expect(screen.getByRole("link", { current: "page" })).toHaveTextContent("Dark mode");
  });
});

describe("SidebarFrame", () => {
  const renderFrame = () =>
    render(
      <SidebarFrame>
        <a href="#runs">Runs</a>
      </SidebarFrame>,
    );

  it("opens and closes the phone drawer with the menu button", async () => {
    renderFrame();
    const sidebar = document.getElementById("sidebar")!;

    expect(sidebar).toHaveClass("invisible");
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(sidebar).toHaveClass("visible");
    await userEvent.click(screen.getByRole("button", { name: "Close menu" }));
    expect(sidebar).toHaveClass("invisible");
  });

  it("closes the drawer on Escape", async () => {
    renderFrame();
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
  });

  it("closes the drawer when a link inside it is followed", async () => {
    renderFrame();
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));

    // fireEvent, not userEvent: jsdom can't follow links, it only needs the click.
    fireEvent.click(screen.getByRole("link", { name: "Runs" }));

    expect(document.getElementById("sidebar")).toHaveClass("invisible");
  });
});
