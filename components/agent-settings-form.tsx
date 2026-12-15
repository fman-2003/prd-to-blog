"use client";

import { useActionState, type ReactNode } from "react";
import { saveAgentSettings } from "@/app/actions/agent-settings";
import { initialFormState } from "@/lib/forms";
import { AGENT_LABELS, AGENT_ROLES, type AgentName } from "@/lib/runs";
// Only lib/settings-form here, never lib/agent-settings: this file runs in
// the browser, and that one names the real models.
import {
  CONFIGURABLE_AGENTS,
  EFFORT_CHOICES,
  EFFORT_LABELS,
  fieldName,
  QUALITY_CHOICES,
  QUALITY_LABELS,
  type FormSetting,
  type FormSettings,
} from "@/lib/settings-form";
import { AgentIcon } from "./icons";
import { buttonClass, cardClass, FormMessage } from "./ui";

export function AgentSettingsForm({
  settings,
  styleEditor,
}: {
  settings: FormSettings;
  styleEditor: FormSetting;
}) {
  const [state, formAction, pending] = useActionState(
    saveAgentSettings,
    initialFormState,
  );

  // After saving (or a failed save) the form shows what was sent; before
  // that, what is stored.
  const picked = (name: string, stored: string) =>
    state.values?.[name] ?? stored;

  return (
    <form action={formAction} className="space-y-4">
      {CONFIGURABLE_AGENTS.map((agent) => {
        const modelField = fieldName(agent, "model");
        const effortField = fieldName(agent, "effort");
        return (
          <AgentRow key={agent} agent={agent}>
            <Toggle
              legend="Quality"
              name={modelField}
              choices={QUALITY_CHOICES}
              labels={QUALITY_LABELS}
              value={picked(modelField, settings[agent].model)}
            />
            <Toggle
              legend="Effort"
              name={effortField}
              choices={EFFORT_CHOICES}
              labels={EFFORT_LABELS}
              value={picked(effortField, settings[agent].effort)}
            />
          </AgentRow>
        );
      })}

      <AgentRow agent="style_editor">
        <p className="text-sm text-muted">
          Fixed: {QUALITY_LABELS[styleEditor.model]}, {styleEditor.effort}{" "}
          effort
        </p>
      </AgentRow>

      <div className="flex flex-wrap items-center gap-4 pt-2">
        <button type="submit" disabled={pending} className={buttonClass}>
          {pending ? "Saving…" : "Save changes"}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

// One card per agent: its name and job on the left, the controls on the right.
function AgentRow({
  agent,
  children,
}: {
  agent: AgentName;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${agent}-title`}
      className={`${cardClass} spotlight flex flex-wrap items-center justify-between gap-5 p-5`}
    >
      <div className="flex min-w-0 gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-panel-2 text-accent-bright">
          <AgentIcon agent={agent} className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 id={`${agent}-title`} className="text-sm font-semibold">
            {AGENT_LABELS[agent]}
          </h2>
          <p className="text-sm text-pretty text-muted">{AGENT_ROLES[agent]}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-5">{children}</div>
    </section>
  );
}

// A segmented switch. Real radio buttons sit underneath (visually hidden),
// so the arrow keys, screen readers and the form all work without extra
// code. A blue pill slides under the picked option ("segmented" in
// app/globals.css); "has-checked:" turns that label's text white. The pill
// is as wide as one option: the grid makes every option the same width.
function Toggle<T extends string>({
  legend,
  name,
  choices,
  labels,
  value,
}: {
  legend: string;
  name: string;
  choices: readonly T[];
  labels: Record<T, string>;
  value: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs text-muted">{legend}</legend>
      <div
        style={{ gridTemplateColumns: `repeat(${choices.length}, 1fr)` }}
        className="segmented relative inline-grid rounded-lg border border-line bg-panel-2 p-0.5"
      >
        <span
          aria-hidden="true"
          style={{ width: `calc((100% - 4px) / ${choices.length})` }}
          className="segmented-pill absolute inset-y-0.5 left-0.5 rounded-md bg-accent shadow-[0_0_16px_-4px_rgb(31_107_255/0.8)] inset-shadow-[0_1px_0_rgb(255_255_255/0.15)] transition-[translate] duration-300 ease-out"
        />
        {choices.map((choice) => (
          <label
            key={choice}
            className="relative flex min-h-11 min-w-20 cursor-pointer items-center justify-center rounded-md px-3 text-sm text-muted transition-colors duration-300 hover:text-ink has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-bright md:min-h-9"
          >
            <input
              type="radio"
              name={name}
              value={choice}
              required
              defaultChecked={choice === value}
              className="sr-only"
            />
            {labels[choice]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
