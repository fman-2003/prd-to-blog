"use client";

import { useState } from "react";
import { CopyIcon, DownloadIcon } from "./icons";
import { secondaryButtonClass } from "./ui";

// "Copy markdown" and "Download .md" buttons. Everything happens in the browser.
export function ArticleActions({
  title,
  markdown,
}: {
  title: string;
  markdown: string;
}) {
  const [notice, setNotice] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setNotice("Copied");
    } catch {
      // For example when the page isn't focused or the browser blocks it.
      setNotice("Copy failed. Use Download instead.");
    }
    setTimeout(() => setNotice(""), 2500);
  }

  function download() {
    const fileName =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 60) || "article";
    const url = URL.createObjectURL(
      new Blob([markdown], { type: "text/markdown" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={copy} className={secondaryButtonClass}>
        <CopyIcon className="size-4" />
        Copy markdown
      </button>
      <button type="button" onClick={download} className={secondaryButtonClass}>
        <DownloadIcon className="size-4" />
        Download .md
      </button>
      {/* aria-live: screen readers read the notice out when it appears. */}
      <span aria-live="polite" className="text-sm text-muted">
        {notice}
      </span>
    </div>
  );
}
