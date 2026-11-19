"use client";

import { useState } from "react";

// "Copy markdown" and "Download .md" buttons. Everything happens in the browser.
export function ArticleActions({
  title,
  markdown,
}: {
  title: string;
  markdown: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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

  const buttonClass =
    "rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800";

  return (
    <div className="flex gap-2">
      <button type="button" onClick={copy} className={buttonClass}>
        {copied ? "Copied" : "Copy markdown"}
      </button>
      <button type="button" onClick={download} className={buttonClass}>
        Download .md
      </button>
    </div>
  );
}
