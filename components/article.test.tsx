// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { article, failedCheck, passedCheck, research } from "@/test/fixtures";
import { ArticleActions } from "./article-actions";
import { ArticleView, toMarkdown } from "./article-view";
import { ClaimsTable } from "./claims-table";

describe("ArticleView", () => {
  it("shows the title, description and body", () => {
    render(<ArticleView article={article} />);
    expect(screen.getByRole("heading", { name: "Work offline" })).toBeInTheDocument();
    expect(screen.getByText("The app now works without a connection.")).toBeInTheDocument();
    expect(screen.getByText(/Offline mode is here/)).toBeInTheDocument();
  });

  it("links [S#] markers to the source list, and leaves unknown ones as text", () => {
    render(<ArticleView article={{ ...article, markdown: "Fact [S1]. Other [S9].", sources: [research.sources[0]] }} />);

    expect(screen.getByRole("link", { name: "[S1]" })).toHaveAttribute("href", "#source-S1");
    expect(screen.queryByRole("link", { name: "[S9]" })).toBeNull();
    expect(screen.getByText(/\[S9\]/)).toBeInTheDocument();
    expect(document.getElementById("source-S1")).toHaveTextContent("Source A");
  });

  it("never renders raw HTML or script links from the article (no XSS)", () => {
    const markdown = [
      "Hello <script>alert(1)</script>",
      '<img src=x onerror="alert(1)">',
      "[click](javascript:alert(1))",
    ].join("\n\n");
    const { container } = render(<ArticleView article={{ ...article, markdown }} />);

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    // The unsafe href is removed, so the text is no longer a working link.
    const link = screen.getByText("click").closest("a");
    expect(link?.getAttribute("href") ?? "").not.toMatch(/javascript:/i);
  });

  it("opens outside links in a new tab without a referrer", () => {
    render(<ArticleView article={{ ...article, markdown: "See [docs](https://docs.test)." }} />);
    const link = screen.getByRole("link", { name: "docs" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow");
  });

  it("warns about claims the fact-checker could not confirm", () => {
    render(<ArticleView article={{ ...article, unresolvedClaims: ["unsupported: Saves 3 hours"] }} />);
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent("could not confirm");
    expect(within(note).getByText("unsupported: Saves 3 hours")).toBeInTheDocument();
  });

  it("has no warning or source list when there is nothing to show", () => {
    render(<ArticleView article={{ ...article, sources: [] }} />);
    expect(screen.queryByRole("note")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Sources" })).toBeNull();
  });
});

describe("toMarkdown", () => {
  it("adds the title and a numbered source list", () => {
    expect(toMarkdown(article)).toBe(
      "# Work offline\n\nOffline mode is here [S1]. It syncs later [S2].\n\n## Sources\n\n" +
        "- [S1] Source A: https://example.com/a\n- [S2] Source B: https://example.com/b\n",
    );
  });

  it("leaves out the source heading when there are no sources", () => {
    expect(toMarkdown({ ...article, sources: [] })).not.toContain("## Sources");
  });
});

describe("ArticleActions", () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  it("copies the markdown and says so", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    // user-event installs its own clipboard; read it back after the click.
    render(<ArticleActions title="T" markdown="# Hello" />);

    await user.click(screen.getByRole("button", { name: "Copy markdown" }));

    expect(await navigator.clipboard.readText()).toBe("# Hello");
    expect(screen.getByText("Copied")).toBeInTheDocument();
    vi.advanceTimersByTime(2500);
    await vi.waitFor(() => expect(screen.queryByText("Copied")).toBeNull());
  });

  it("suggests Download when the browser blocks copying", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<ArticleActions title="T" markdown="# Hello" />);
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("blocked"));

    await user.click(screen.getByRole("button", { name: "Copy markdown" }));

    expect(await screen.findByText("Copy failed. Use Download instead.")).toBeInTheDocument();
  });

  it("downloads a .md file named after the title", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe("offline-mode-is-here.md");
    });
    render(<ArticleActions title="Offline Mode Is Here!" markdown="# Hello" />);

    await user.click(screen.getByRole("button", { name: "Download .md" }));

    expect(click).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  });

  it("falls back to article.md for a title with no letters", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
    let name = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
    render(<ArticleActions title="!!!" markdown="x" />);

    await user.click(screen.getByRole("button", { name: "Download .md" }));
    expect(name).toBe("article.md");
  });
});

describe("ClaimsTable", () => {
  it("lists problem claims first, with verdict counts", () => {
    render(<ClaimsTable factCheck={failedCheck} attempt={3} sources={research.sources} />);

    const rows = screen.getAllByRole("row").slice(1); // skip the header row
    expect(rows.map((row) => within(row).getAllByRole("cell")[0].textContent)).toEqual([
      "contradicted",
      "unsupported",
      "supported",
    ]);
    expect(screen.getByText("Not passed")).toBeInTheDocument();
    expect(screen.getByText("on attempt 3")).toBeInTheDocument();
    expect(screen.getByText("1 supported")).toBeInTheDocument();
    expect(screen.getByText("1 contradicted")).toBeInTheDocument();
  });

  it("links known sources, marks unknown ones and labels PRD claims", () => {
    render(<ClaimsTable factCheck={{ ...passedCheck, claims: [...passedCheck.claims, failedCheck.claims[2]] }} attempt={1} sources={research.sources} />);

    expect(screen.getByRole("link", { name: "[S1]" })).toHaveAttribute("href", "https://example.com/a");
    expect(screen.getByText("[S9]?")).toBeInTheDocument();
    expect(screen.getByText("PRD")).toBeInTheDocument();
  });
});
