// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLiveRun } from "./use-live-run";

type Handler = (payload: unknown) => void;

// A fake Supabase browser client that records the channel's listeners, so a
// test can play database changes to the hook.
const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  setAuth: vi.fn(),
  removeChannel: vi.fn(),
  channelName: "",
  listeners: [] as { filter: { table?: string; filter?: string }; handler: Handler }[],
  onStatus: null as null | ((status: string) => void),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/lib/supabase/browser", () => ({
  createClient: () => ({
    realtime: { setAuth: mocks.setAuth },
    removeChannel: mocks.removeChannel,
    channel(name: string) {
      mocks.channelName = name;
      const channel = {
        on(_type: string, filter: { table?: string; filter?: string }, handler: Handler) {
          mocks.listeners.push({ filter, handler });
          return channel;
        },
        subscribe(onStatus: (status: string) => void) {
          mocks.onStatus = onStatus;
          return channel;
        },
      };
      return channel;
    },
  }),
}));

// Sends a change of `table` to the hook.
const change = (table: string, payload: unknown) =>
  act(() => mocks.listeners.find((l) => l.filter.table === table)!.handler(payload));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listeners = [];
  mocks.onStatus = null;
  mocks.setAuth.mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

describe("useLiveRun", () => {
  it("does not connect for a finished run", async () => {
    renderHook(() => useLiveRun("r1", false));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(mocks.setAuth).not.toHaveBeenCalled();
  });

  it("signs in to Realtime before listening to this run only", async () => {
    renderHook(() => useLiveRun("r1", true));

    await waitFor(() => expect(mocks.listeners).toHaveLength(3));
    expect(mocks.setAuth).toHaveBeenCalled();
    expect(mocks.channelName).toBe("run-r1");
    expect(mocks.listeners[0].filter).toMatchObject({ table: "runs", filter: "id=eq.r1" });
    expect(mocks.listeners[1].filter).toMatchObject({ table: "run_steps", filter: "run_id=eq.r1" });
  });

  it("returns live text of a running step without reloading the page", async () => {
    const { result } = renderHook(() => useLiveRun("r1", true));
    await waitFor(() => expect(mocks.listeners).toHaveLength(3));

    change("run_steps", { eventType: "UPDATE", new: { id: "s1", status: "running", live_text: "Hello" } });

    expect(result.current).toEqual({ s1: "Hello" });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("reloads the page once for a batch of other changes", async () => {
    renderHook(() => useLiveRun("r1", true));
    await waitFor(() => expect(mocks.listeners).toHaveLength(3));
    vi.useFakeTimers();

    change("run_steps", { eventType: "INSERT", new: { id: "s2", status: "running" } });
    change("run_steps", { eventType: "UPDATE", new: { id: "s1", status: "completed" } });
    change("runs", { eventType: "UPDATE", new: {} });
    vi.advanceTimersByTime(300);

    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("reloads once subscribed, to catch changes made before", async () => {
    renderHook(() => useLiveRun("r1", true));
    await waitFor(() => expect(mocks.onStatus).not.toBeNull());
    vi.useFakeTimers();

    act(() => mocks.onStatus!("SUBSCRIBED"));
    vi.advanceTimersByTime(300);

    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("leaves the channel when the page closes", async () => {
    const { unmount } = renderHook(() => useLiveRun("r1", true));
    await waitFor(() => expect(mocks.listeners).toHaveLength(3));

    unmount();

    expect(mocks.removeChannel).toHaveBeenCalled();
  });

  it("does not join if the page closed while connecting", async () => {
    let finishAuth = () => {};
    mocks.setAuth.mockReturnValue(new Promise<void>((resolve) => (finishAuth = resolve)));
    const { unmount } = renderHook(() => useLiveRun("r1", true));
    await waitFor(() => expect(mocks.setAuth).toHaveBeenCalled());

    unmount();
    await act(async () => finishAuth());

    expect(mocks.listeners).toHaveLength(0);
  });

  it("logs, and does not crash, when Realtime can't start", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.setAuth.mockRejectedValue(new Error("offline"));

    renderHook(() => useLiveRun("r1", true));

    await waitFor(() => expect(error).toHaveBeenCalledWith("Live updates could not start", expect.any(Error)));
    error.mockRestore();
  });
});
