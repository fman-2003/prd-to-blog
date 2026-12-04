"use client";

import {
  useActionState,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { createRun } from "@/app/actions/runs";
import { initialFormState } from "@/lib/forms";
import { prdFileError, titleFromFileName } from "@/lib/prd-file";
import { PRD_MAX_CHARS, TITLE_MAX_CHARS } from "@/lib/runs";
import { UploadIcon } from "./icons";
import {
  BorderBeam,
  buttonClass,
  cardClass,
  FormMessage,
  inputClass,
  labelClass,
  secondaryButtonClass,
} from "./ui";

// Only drags that carry files; dragged text still drops into the textarea
// as usual.
const hasFiles = (event: DragEvent) =>
  event.dataTransfer.types.includes("Files");

export function PrdForm() {
  const [state, formAction, pending] = useActionState(createRun, initialFormState);
  // What the last file did: "Loaded …" or why it was refused.
  const [fileNote, setFileNote] = useState({ text: "", error: false });
  // True while a file is dragged over the form (shows the drop overlay).
  const [dragging, setDragging] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const prdRef = useRef<HTMLTextAreaElement>(null);

  // Reads a .md/.txt file in the browser and puts its text in the textarea.
  async function loadFile(file: File) {
    const error = prdFileError(file);
    if (error) {
      setFileNote({ text: error, error: true });
      return;
    }
    if (!prdRef.current) return;
    const text = await file.text();
    prdRef.current.value = text.slice(0, PRD_MAX_CHARS);
    const cut = text.length > PRD_MAX_CHARS;
    setFileNote({
      text: `Loaded ${file.name}${cut ? `, cut to ${PRD_MAX_CHARS.toLocaleString("en-US")} characters` : ""}`,
      error: false,
    });
    if (titleRef.current && !titleRef.current.value) {
      titleRef.current.value = titleFromFileName(file.name).slice(0, TITLE_MAX_CHARS);
    }
  }

  function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so picking the same file again still counts as a change.
    event.target.value = "";
    if (file) void loadFile(file);
  }

  // preventDefault on dragover is what lets a drop happen here (otherwise
  // the browser opens the file and leaves the page).
  function onDragOver(event: DragEvent) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setDragging(true);
  }

  // Moving onto a child of the form also fires dragleave; only a pointer
  // that left the form for good hides the overlay.
  function onDragLeave(event: DragEvent) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setDragging(false);
    }
  }

  function onDrop(event: DragEvent) {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setDragging(false);
    const { files } = event.dataTransfer;
    if (files.length > 1) {
      setFileNote({ text: "Drop one file at a time.", error: true });
      return;
    }
    if (files[0]) void loadFile(files[0]);
  }

  return (
    <form
      action={formAction}
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`${cardClass} relative space-y-5 p-5 md:p-6`}
    >
      {/* A light runs round the form while the run is being created. */}
      {pending && <BorderBeam />}

      {/* The drop overlay (from "File Dropzone" by joyco on 21st.dev).
          pointer-events-none: it must not catch the drag events itself, or
          it would flicker as the form "loses" the pointer to it. m-0 undoes
          the space-y-5 margin, which would lift its bottom edge. */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-20 m-0 grid place-items-center rounded-xl border-2 border-dashed border-accent-bright/70 bg-canvas/85 backdrop-blur-sm transition-[opacity,visibility] duration-200 ${
          dragging ? "visible opacity-100" : "invisible opacity-0"
        }`}
      >
        <div className="text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-xl bg-accent/15 text-accent-bright ring-1 ring-accent/30">
            <UploadIcon className="size-6" />
          </span>
          <p className="mt-4 font-medium">Drop the file to load it</p>
          <p className="mt-1 text-sm text-muted">.md or .txt, up to 1 MB</p>
        </div>
      </div>

      <div>
        <label htmlFor="title" className={labelClass}>
          Title
        </label>
        <input
          ref={titleRef}
          id="title"
          name="title"
          required
          autoComplete="off"
          maxLength={TITLE_MAX_CHARS}
          defaultValue={state.values?.title}
          placeholder="Offline mode for the mobile app…"
          className={inputClass}
        />
      </div>

      <div>
        <div className="flex items-end justify-between gap-3">
          <label htmlFor="prdText" className={labelClass}>
            PRD
          </label>
          <span className="text-xs text-muted">
            Up to {PRD_MAX_CHARS.toLocaleString("en-US")} characters
          </span>
        </div>
        <textarea
          ref={prdRef}
          id="prdText"
          name="prdText"
          required
          rows={14}
          maxLength={PRD_MAX_CHARS}
          defaultValue={state.values?.prdText}
          placeholder="Paste the product requirement document here…"
          className={`${inputClass} font-mono leading-relaxed`}
        />
      </div>

      {/* The real file input is visually hidden; its label is the button.
          "peer" lets the label show the focus ring when the input has focus. */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          id="prdFile"
          type="file"
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          onChange={onPick}
          className="peer sr-only"
        />
        <label
          htmlFor="prdFile"
          className={`${secondaryButtonClass} cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-bright`}
        >
          <UploadIcon className="size-4" />
          Upload a .md or .txt file
        </label>
        {fileNote.text ? (
          <span
            role={fileNote.error ? "alert" : "status"}
            className={`min-w-0 truncate text-sm ${fileNote.error ? "text-red-300" : "text-muted"}`}
          >
            {fileNote.text}
          </span>
        ) : (
          <span className="hidden text-sm text-muted sm:inline">
            or drop it on this form
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-line pt-5">
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Starting run…" : "Create blog post"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
