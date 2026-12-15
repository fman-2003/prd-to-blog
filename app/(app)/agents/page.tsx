import type { Metadata } from "next";
import { AgentSettingsForm } from "@/components/agent-settings-form";
import { PageTransition, SuspenseReveal } from "@/components/transitions";
import { cardClass, LoadingText, PageHeader } from "@/components/ui";
import {
  loadAgentSettings,
  STYLE_EDITOR_SETTING,
  toFormSetting,
  toFormSettings,
} from "@/lib/agent-settings";
import { requireUser } from "@/lib/auth";
import {
  EFFORT_CHOICES,
  EFFORT_LABELS,
  QUALITY_CHOICES,
  QUALITY_LABELS,
} from "@/lib/settings-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Agents" };

// The heading and guide are static and load instantly; the form streams in
// once the user's settings are read.
export default function AgentsPage() {
  return (
    <PageTransition>
      <div className="space-y-8">
        <PageHeader
          title="Agents"
          description="Pick the quality and effort for each agent. Changes apply to your next run."
        />
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <SuspenseReveal
            fallback={<LoadingText>Loading settings…</LoadingText>}
          >
            <Settings />
          </SuspenseReveal>
          <Guide />
        </div>
      </div>
    </PageTransition>
  );
}

async function Settings() {
  const user = await requireUser();
  const settings = await loadAgentSettings(await createClient(), user.id);
  // The form runs in the browser, so it gets "good" or "better", never the
  // real model names.
  return (
    <AgentSettingsForm
      settings={toFormSettings(settings)}
      styleEditor={toFormSetting(STYLE_EDITOR_SETTING)}
    />
  );
}

const QUALITY_NOTES = {
  good: "Faster and half the price. Fine for most research and writing.",
  better: "The strongest option. Best for careful judgement, like checking claims.",
};

const EFFORT_NOTES = {
  medium: "Thinks less. Faster and cheaper, but may miss more.",
  high: "Thinks longer. Better results, but slower and uses more tokens.",
};

function Guide() {
  return (
    <aside aria-labelledby="guide-title" className={`${cardClass} p-5`}>
      <h2 id="guide-title" className="text-sm font-semibold">
        What the options mean
      </h2>

      <dl className="mt-4 space-y-4 text-sm">
        {QUALITY_CHOICES.map((choice) => (
          <div key={choice}>
            <dt className="font-medium">{QUALITY_LABELS[choice]} quality</dt>
            <dd className="mt-0.5 text-muted">{QUALITY_NOTES[choice]}</dd>
          </div>
        ))}
        {EFFORT_CHOICES.map((effort) => (
          <div key={effort}>
            <dt className="font-medium">{EFFORT_LABELS[effort]} effort</dt>
            <dd className="mt-0.5 text-muted">{EFFORT_NOTES[effort]}</dd>
          </div>
        ))}
      </dl>

      {/* 5 minutes is maxDuration on the new run page (app/(app)/page.tsx). */}
      <p className="mt-5 rounded-lg bg-accent/10 px-3 py-2.5 text-xs leading-relaxed text-accent-bright ring-1 ring-accent/20 ring-inset">
        A run must finish within 5 minutes. Better quality and high effort on every agent
        make a run slower, and each revision runs the writer and fact-checker
        again.
      </p>
    </aside>
  );
}
