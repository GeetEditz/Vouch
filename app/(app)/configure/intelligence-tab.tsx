"use client";

import { SaveForm, SelectField, useDraft } from "@/components/app/form-bits";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ENGINE_FEATURES, type EngineFeature, type Settings } from "@/lib/settings";

import { saveSettings } from "./actions";
import { ChoiceCard } from "./choice-card";

const FEATURE_LABELS: Record<EngineFeature, string> = {
  resume: "Resume parsing",
  matching: "Job matching",
  jobPage: "Job link reading",
  emailWriting: "Email writing",
  replyClassification: "Reply understanding",
  autoReply: "Auto-reply drafting",
};

const allFeatures = (choice: "rules" | "ai") =>
  Object.fromEntries(ENGINE_FEATURES.map((f) => [f, choice])) as Record<EngineFeature, "rules" | "ai">;

const save = (value: Settings["intelligence"]) => saveSettings({ section: "intelligence", value });

export function IntelligenceTab({
  initial,
  unavailable,
  usedToday,
  dailyLimit,
}: {
  initial: Settings["intelligence"];
  /** Why AI can't be chosen, or null when it can. */
  unavailable: string | null;
  usedToday: number;
  dailyLimit: number;
}) {
  const draft = useDraft(unavailable ? { mode: "rules" as const, overrides: allFeatures("rules") } : initial, save);
  const { value, set } = draft;

  return (
    <SaveForm draft={draft}>
      {unavailable ? (
        <p id="ai-unavailable" role="status" className="rounded-xl border bg-card p-4 text-sm">
          {unavailable}. Everything runs on rules.
        </p>
      ) : null}

      <fieldset aria-describedby={unavailable ? "ai-unavailable" : undefined}>
        <legend className="mb-2 text-sm font-medium">How the agent thinks</legend>
        <RadioGroup
          value={value.mode}
          onValueChange={(mode) => {
            const next = mode === "ai" ? "ai" : "rules";
            set({ mode: next, overrides: allFeatures(next) });
          }}
          className="grid gap-3 sm:grid-cols-2"
        >
          <ChoiceCard
            id="engine-rules"
            control={<RadioGroupItem id="engine-rules" value="rules" />}
            title="Rule-based (free, predictable)"
            description="Fixed rules and your templates. The default."
          />
          <ChoiceCard
            id="engine-ai"
            control={<RadioGroupItem id="engine-ai" value="ai" disabled={Boolean(unavailable)} />}
            title="AI-assisted (smarter, uses AI credits)"
            description="Falls back to rules whenever AI fails."
          />
        </RadioGroup>
      </fieldset>

      <details className="rounded-xl border bg-card p-4">
        <summary className="cursor-pointer rounded-sm text-sm font-medium">Advanced: choose per feature</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {ENGINE_FEATURES.map((feature) => (
            <SelectField
              key={feature}
              id={`engine-${feature}`}
              label={FEATURE_LABELS[feature]}
              value={value.overrides[feature]}
              options={[
                { value: "rules", label: "Rules" },
                { value: "ai", label: "AI", disabled: Boolean(unavailable) },
              ]}
              onChange={(v) =>
                set({ overrides: { ...value.overrides, [feature]: v === "ai" ? "ai" : "rules" } })
              }
            />
          ))}
        </div>
      </details>

      <p className="num text-sm">
        {usedToday} / {dailyLimit} AI actions today
      </p>
    </SaveForm>
  );
}
