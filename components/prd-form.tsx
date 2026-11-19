"use client";

import { useActionState, useRef, type ChangeEvent } from "react";
import { createRun } from "@/app/actions/runs";
import { initialFormState } from "@/lib/forms";
import { PRD_MAX_CHARS, TITLE_MAX_CHARS } from "@/lib/runs";
import { buttonClass, FormMessage, inputClass, labelClass } from "./ui";

export function PrdForm() {
  const [state, formAction, pending] = useActionState(createRun, initialFormState);
  const titleRef = useRef<HTMLInputElement>(null);
  const prdRef = useRef<HTMLTextAreaElement>(null);

  // Reads a .md/.txt file in the browser and puts its text in the textarea.
  async function loadFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !prdRef.current) return;
    prdRef.current.value = (await file.text()).slice(0, PRD_MAX_CHARS);
    if (titleRef.current && !titleRef.current.value) {
      titleRef.current.value = file.name.replace(/\.(md|txt)$/i, "");
    }
  }

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="title" className={labelClass}>
          Title
        </label>
        <input
          ref={titleRef}
          id="title"
          name="title"
          required
          maxLength={TITLE_MAX_CHARS}
          defaultValue={state.values?.title}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="prdText" className={labelClass}>
          PRD
        </label>
        <textarea
          ref={prdRef}
          id="prdText"
          name="prdText"
          required
          rows={12}
          maxLength={PRD_MAX_CHARS}
          defaultValue={state.values?.prdText}
          placeholder="Paste the product requirement document here"
          className={`${inputClass} font-mono`}
        />
      </div>
      <div>
        <label htmlFor="prdFile" className={labelClass}>
          Or upload a .md or .txt file
        </label>
        <input
          id="prdFile"
          type="file"
          accept=".md,.txt,text/markdown,text/plain"
          onChange={loadFile}
          className="mt-1 text-sm"
        />
      </div>
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Saving..." : "Create blog post"}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
