import { describe, expect, it } from "vitest";
import { readFields } from "./forms";

describe("readFields", () => {
  it("reads the asked-for text fields only", () => {
    const form = new FormData();
    form.set("title", "Hello");
    form.set("extra", "ignored");
    expect(readFields(form, ["title"])).toEqual({ title: "Hello" });
  });

  it("turns missing and file fields into empty strings", () => {
    const form = new FormData();
    form.set("upload", new Blob(["x"]), "a.txt");
    expect(readFields(form, ["missing", "upload"])).toEqual({ missing: "", upload: "" });
  });
});
