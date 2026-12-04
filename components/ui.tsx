import type { ReactNode } from "react";
import type { FormState } from "@/lib/forms";
import { Brand } from "./brand";

// Shared Tailwind classes, so every page uses the same parts.
export const labelClass = "block text-sm font-medium text-ink";

export const inputClass =
  "mt-1.5 w-full rounded-lg border border-line bg-panel-2 px-3 py-2 text-sm text-ink placeholder:text-muted/70 transition-colors hover:border-line-strong focus:border-accent-bright focus:outline-none focus:ring-2 focus:ring-accent/30";

const buttonBase =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-50";

// The main action on a screen (one per screen).
export const buttonClass = `${buttonBase} bg-accent px-4 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.15)] hover:bg-accent-hover hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.15),0_0_24px_-6px_rgb(31_107_255/0.8)]`;

// Everything else: quieter, with a border.
export const secondaryButtonClass = `${buttonBase} border border-line bg-panel-2 px-3 text-ink hover:border-line-strong hover:bg-[#16223a]`;

// The inset shadow is a faint light on the top edge, so cards look raised.
// inset-shadow-* adds to shadow-* instead of replacing it.
export const cardClass =
  "rounded-xl border border-line bg-panel inset-shadow-[0_1px_0_rgb(255_255_255/0.04)]";

// A light that runs around the border of its parent, to show something is
// working. The parent needs a position (relative) and a border radius.
export function BorderBeam() {
  return <span aria-hidden="true" className="border-beam" />;
}

// "Loading…" text with a band of light sweeping across it.
export function LoadingText({ children }: { children: ReactNode }) {
  return <p className="shimmer-text text-sm text-muted">{children}</p>;
}

// Title, one line of description and optional actions at the top of a page.
export function PageHeader({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-pretty text-muted">{description}</p>
        )}
      </div>
      {children}
    </header>
  );
}

// A titled block of a page. The id lets other parts link to it (#claims).
export function Section({
  id,
  title,
  actions,
  children,
}: {
  id: string;
  title: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${id}-title`} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

// A small number with a label, for summary rows.
export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className={`${cardClass} px-4 py-3`}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 truncate text-sm font-medium tabular-nums">{value}</dd>
    </div>
  );
}

// A single card in the middle of the screen, for pages outside the sidebar
// frame (sign in, errors, not found). Dots fade out around it. `beam` runs
// a light around the card (the sign-in page uses it).
export function CenteredPage({
  beam = false,
  children,
}: {
  beam?: boolean;
  children: ReactNode;
}) {
  return (
    <main
      id="content"
      className="relative grid min-h-dvh place-items-center overflow-hidden px-5 py-16"
    >
      <div
        aria-hidden="true"
        className="bg-dots pointer-events-none absolute inset-0 mask-[radial-gradient(ellipse_at_center,black_15%,transparent_65%)]"
      />
      <div className="relative w-full max-w-sm space-y-6">
        <Brand />
        <div
          className={`${cardClass} relative space-y-5 p-6 shadow-2xl shadow-black/40`}
        >
          {beam && <BorderBeam />}
          {children}
        </div>
      </div>
    </main>
  );
}

// Shows a form's error or success message. role="status"/"alert" so screen readers announce it.
export function FormMessage({ state }: { state: FormState }) {
  if (state.error) {
    return (
      <p role="alert" className="text-sm text-red-300">
        {state.error}
      </p>
    );
  }
  if (state.message) {
    return (
      <p role="status" className="text-sm text-emerald-300">
        {state.message}
      </p>
    );
  }
  return null;
}
