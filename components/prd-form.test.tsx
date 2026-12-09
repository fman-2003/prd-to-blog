// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRD_MAX_CHARS } from "@/lib/runs";
import { PrdForm } from "./prd-form";

const mocks = vi.hoisted(() => ({ createRun: vi.fn() }));
vi.mock("@/app/actions/runs", () => ({ createRun: mocks.createRun }));

const file = (name: string, text: string, type = "") => new File([text], name, { type });
const titleInput = () => screen.getByLabelText("Title") as HTMLInputElement;
const prdInput = () => screen.getByLabelText("PRD") as HTMLTextAreaElement;
const upload = (picked: File) => userEvent.upload(screen.getByLabelText(/Upload a .md or .txt file/), picked);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.createRun.mockResolvedValue({});
});

describe("PrdForm", () => {
  it("loads an uploaded .md file into the form, with its name as the title", async () => {
    render(<PrdForm />);

    await upload(file("offline-mode.md", "# Offline mode\nDetails"));

    await waitFor(() => expect(prdInput().value).toBe("# Offline mode\nDetails"));
    expect(titleInput().value).toBe("offline-mode");
    expect(screen.getByRole("status")).toHaveTextContent("Loaded offline-mode.md");
  });

  it("keeps a title the user already typed", async () => {
    render(<PrdForm />);
    await userEvent.type(titleInput(), "My title");

    await upload(file("notes.txt", "Some PRD text"));

    await waitFor(() => expect(prdInput().value).toBe("Some PRD text"));
    expect(titleInput().value).toBe("My title");
  });

  it("refuses a file that is not .md or .txt", async () => {
    render(<PrdForm />);
    // applyAccept: false lets the test pick a file the picker would hide.
    await userEvent.setup({ applyAccept: false }).upload(
      screen.getByLabelText(/Upload/),
      file("spec.pdf", "%PDF", "application/pdf"),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Use a .md or .txt file.");
    expect(prdInput().value).toBe("");
  });

  it("refuses an empty file", async () => {
    render(<PrdForm />);
    await upload(file("empty.md", ""));
    expect(await screen.findByRole("alert")).toHaveTextContent("That file is empty.");
  });

  it("cuts a file that is too long to the PRD limit", async () => {
    render(<PrdForm />);
    await upload(file("long.md", "x".repeat(PRD_MAX_CHARS + 10)));

    await waitFor(() => expect(prdInput().value).toHaveLength(PRD_MAX_CHARS));
    expect(screen.getByRole("status")).toHaveTextContent("cut to 50,000 characters");
  });

  it("loads a dropped file and refuses several at once", async () => {
    render(<PrdForm />);
    const form = prdInput().closest("form")!;
    const drop = (files: File[]) =>
      fireEvent.drop(form, { dataTransfer: { files, types: ["Files"] } });

    drop([file("a.md", "one"), file("b.md", "two")]);
    expect(await screen.findByRole("alert")).toHaveTextContent("Drop one file at a time.");

    drop([file("dropped.md", "Dropped PRD")]);
    await waitFor(() => expect(prdInput().value).toBe("Dropped PRD"));
  });

  it("shows the drop overlay while a file is dragged over the form", () => {
    render(<PrdForm />);
    const form = prdInput().closest("form")!;
    const overlay = screen.getByText("Drop the file to load it").closest("[aria-hidden]")!;

    expect(overlay).toHaveClass("invisible");
    fireEvent.dragOver(form, { dataTransfer: { types: ["Files"] } });
    expect(overlay).toHaveClass("visible");
    fireEvent.dragLeave(form, { relatedTarget: null });
    expect(overlay).toHaveClass("invisible");
  });

  it("sends the form to createRun and shows its error, keeping the text", async () => {
    mocks.createRun.mockResolvedValue({
      error: "You already have a run in progress. Wait for it to finish.",
      values: { title: "Offline", prdText: "Long enough PRD text" },
    });
    render(<PrdForm />);
    await userEvent.type(titleInput(), "Offline");
    await userEvent.type(prdInput(), "Long enough PRD text");

    await userEvent.click(screen.getByRole("button", { name: "Create blog post" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("already have a run in progress");
    const sent = mocks.createRun.mock.calls[0][1] as FormData;
    expect(sent.get("title")).toBe("Offline");
    expect(sent.get("prdText")).toBe("Long enough PRD text");
    expect(titleInput().value).toBe("Offline");
  });

  it("limits the inputs to the server's limits", () => {
    render(<PrdForm />);
    expect(titleInput()).toHaveAttribute("maxLength", "200");
    expect(prdInput()).toHaveAttribute("maxLength", String(PRD_MAX_CHARS));
    expect(titleInput()).toBeRequired();
    expect(prdInput()).toBeRequired();
  });
});
