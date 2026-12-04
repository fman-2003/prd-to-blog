import { describe, expect, it } from "vitest";
import { PRD_FILE_MAX_BYTES, prdFileError, titleFromFileName } from "./prd-file";

const file = (name: string, type = "", size = 100) => ({ name, type, size });

describe("prdFileError", () => {
  it("accepts Markdown and text files, even with no type", () => {
    expect(prdFileError(file("prd.md"))).toBeNull();
    expect(prdFileError(file("PRD.MARKDOWN"))).toBeNull();
    expect(prdFileError(file("notes.txt", "text/plain"))).toBeNull();
    expect(prdFileError(file("README", "text/plain"))).toBeNull();
  });

  it("rejects other kinds of files", () => {
    expect(prdFileError(file("spec.pdf", "application/pdf"))).toMatch(/\.md or \.txt/);
    expect(prdFileError(file("photo.png", "image/png"))).toMatch(/\.md or \.txt/);
    expect(prdFileError(file("prd.md.exe"))).toMatch(/\.md or \.txt/);
  });

  it("rejects empty and oversized files", () => {
    expect(prdFileError(file("prd.md", "", 0))).toMatch(/empty/);
    expect(prdFileError(file("prd.md", "", PRD_FILE_MAX_BYTES))).toBeNull();
    expect(prdFileError(file("prd.md", "", PRD_FILE_MAX_BYTES + 1))).toMatch(/too big/);
  });
});

describe("titleFromFileName", () => {
  it("drops the extension", () => {
    expect(titleFromFileName("Offline mode.md")).toBe("Offline mode");
    expect(titleFromFileName("billing.TXT")).toBe("billing");
    expect(titleFromFileName("v2.notes.markdown")).toBe("v2.notes");
  });
});
