import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDuration,
  isActive,
  NewRunSchema,
  PRD_MAX_CHARS,
  PRD_MIN_CHARS,
  RunIdSchema,
  TITLE_MAX_CHARS,
} from "./runs";

const prd = "x".repeat(PRD_MIN_CHARS);

describe("NewRunSchema", () => {
  it("accepts a title and a long enough PRD, trimmed", () => {
    const parsed = NewRunSchema.safeParse({ title: "  Offline  ", prdText: `  ${prd}  ` });
    expect(parsed.success && parsed.data).toEqual({ title: "Offline", prdText: prd });
  });

  it("rejects a blank title", () => {
    const parsed = NewRunSchema.safeParse({ title: "   ", prdText: prd });
    expect(parsed.error?.issues[0].message).toBe("Add a title.");
  });

  it("rejects a title that is too long", () => {
    const parsed = NewRunSchema.safeParse({ title: "t".repeat(TITLE_MAX_CHARS + 1), prdText: prd });
    expect(parsed.success).toBe(false);
  });

  it("counts PRD length after trimming", () => {
    const short = `${"x".repeat(PRD_MIN_CHARS - 1)}          `;
    const parsed = NewRunSchema.safeParse({ title: "T", prdText: short });
    expect(parsed.error?.issues[0].message).toMatch(/too short/);
  });

  it("rejects a PRD over the limit, with the limit in the message", () => {
    const parsed = NewRunSchema.safeParse({ title: "T", prdText: "x".repeat(PRD_MAX_CHARS + 1) });
    expect(parsed.error?.issues[0].message).toBe("The PRD must be under 50,000 characters.");
  });

  it("accepts a PRD of exactly the limits", () => {
    expect(NewRunSchema.safeParse({ title: "T", prdText: "x".repeat(PRD_MAX_CHARS) }).success).toBe(true);
    expect(NewRunSchema.safeParse({ title: "T".repeat(TITLE_MAX_CHARS), prdText: prd }).success).toBe(true);
  });
});

describe("RunIdSchema", () => {
  it("accepts a uuid and rejects anything else", () => {
    expect(RunIdSchema.safeParse("6f1c2b4e-8a3d-4c2f-9b1a-0d2e3f4a5b6c").success).toBe(true);
    expect(RunIdSchema.safeParse("1").success).toBe(false);
    expect(RunIdSchema.safeParse("' or 1=1 --").success).toBe(false);
  });
});

describe("isActive", () => {
  it("is true only while queued or running", () => {
    expect(isActive("queued")).toBe(true);
    expect(isActive("running")).toBe(true);
    expect(isActive("completed")).toBe(false);
    expect(isActive("failed")).toBe(false);
  });
});

describe("formatDuration", () => {
  it("shows seconds with one decimal under a minute", () => {
    expect(formatDuration(0)).toBe("0.0s");
    expect(formatDuration(42300)).toBe("42.3s");
    expect(formatDuration(59_999)).toBe("60.0s");
  });

  it("shows minutes and seconds from one minute", () => {
    expect(formatDuration(60_000)).toBe("1m 0s");
    expect(formatDuration(151_000)).toBe("2m 31s");
  });
});

describe("formatDate", () => {
  it("formats in UTC, whatever the machine's time zone", () => {
    expect(formatDate("2026-03-05T14:07:00Z")).toBe("Mar 5, 2026, 2:07 PM UTC");
  });
});
