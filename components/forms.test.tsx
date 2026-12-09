// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AGENT_SETTINGS } from "@/lib/agent-settings";
import { AgentSettingsForm } from "./agent-settings-form";
import { LoginForm } from "./login-form";

const mocks = vi.hoisted(() => ({
  saveAgentSettings: vi.fn(),
  sendMagicLink: vi.fn(),
  search: "",
}));
vi.mock("@/app/actions/agent-settings", () => ({ saveAgentSettings: mocks.saveAgentSettings }));
vi.mock("@/app/actions/auth", () => ({ sendMagicLink: mocks.sendMagicLink }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(mocks.search) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.search = "";
});

// The picked option of one toggle, e.g. checked("Writer", "Model").
function checked(agent: string, legend: string) {
  const group = within(screen.getByRole("region", { name: agent })).getByRole("group", { name: legend });
  return within(group)
    .getAllByRole("radio")
    .find((radio) => (radio as HTMLInputElement).checked)
    ?.closest("label")?.textContent;
}

describe("AgentSettingsForm", () => {
  it("shows the stored choice for each agent", () => {
    render(<AgentSettingsForm settings={{ ...DEFAULT_AGENT_SETTINGS, writer: { model: "opus", effort: "medium" } }} />);

    expect(checked("Writer", "Model")).toBe("Opus");
    expect(checked("Writer", "Effort")).toBe("Medium");
    expect(checked("Fact-checker", "Model")).toBe("Opus");
    expect(checked("Researcher", "Model")).toBe("Sonnet");
  });

  it("shows the style editor as fixed, with no controls", () => {
    render(<AgentSettingsForm settings={DEFAULT_AGENT_SETTINGS} />);
    const editor = screen.getByRole("region", { name: "Style editor" });
    expect(editor).toHaveTextContent("Fixed: Sonnet, low effort");
    expect(within(editor).queryByRole("radio")).toBeNull();
  });

  it("sends every choice and shows the saved message", async () => {
    mocks.saveAgentSettings.mockImplementation(async (_prev: unknown, data: FormData) => ({
      message: "Saved. Your next run uses these settings.",
      values: Object.fromEntries(data) as Record<string, string>,
    }));
    render(<AgentSettingsForm settings={DEFAULT_AGENT_SETTINGS} />);

    const writer = screen.getByRole("region", { name: "Writer" });
    await userEvent.click(within(writer).getByRole("radio", { name: "Opus" }));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved.");
    const sent = Object.fromEntries(mocks.saveAgentSettings.mock.calls[0][1] as FormData);
    expect(sent).toEqual({
      "researcher.model": "sonnet",
      "researcher.effort": "high",
      "writer.model": "opus",
      "writer.effort": "high",
      "fact_checker.model": "opus",
      "fact_checker.effort": "high",
    });
    // The form shows what was saved, not the old stored value.
    expect(checked("Writer", "Model")).toBe("Opus");
  });
});

describe("LoginForm", () => {
  it("sends the email and shows the result", async () => {
    mocks.sendMagicLink.mockResolvedValue({ message: "Check your email for a sign-in link." });
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Send sign-in link" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Check your email");
    expect((mocks.sendMagicLink.mock.calls[0][1] as FormData).get("email")).toBe("ada@example.com");
  });

  it("explains an expired link from the callback", () => {
    mocks.search = "error=link";
    render(<LoginForm />);
    expect(screen.getByRole("alert")).toHaveTextContent("invalid or expired");
  });

  it("keeps the typed email after an error", async () => {
    mocks.sendMagicLink.mockResolvedValue({ error: "Could not send the link.", values: { email: "ada@example.com" } });
    render(<LoginForm />);

    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Send sign-in link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not send the link.");
    expect(screen.getByLabelText("Email")).toHaveValue("ada@example.com");
  });
});
