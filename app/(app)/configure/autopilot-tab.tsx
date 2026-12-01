"use client";

import { SaveForm, SelectField, SwitchRow, TagInput, useDraft } from "@/components/app/form-bits";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import type { Settings } from "@/lib/settings";

import { saveSettings } from "./actions";
import { ChoiceCard } from "./choice-card";
import { StopEverything } from "./stop-everything";

const save = (value: Settings["autopilot"]) => saveSettings({ section: "autopilot", value });

export function AutopilotTab({
  initial,
  planRuns,
  proposed,
  setup = false,
}: {
  initial: Settings["autopilot"];
  planRuns: number;
  proposed?: Settings["autopilot"];
  /** In onboarding the mode is chosen last and there is nothing to stop yet. */
  setup?: boolean;
}) {
  const draft = useDraft(initial, save, proposed);
  const { value, set } = draft;

  return (
    <>
      <SaveForm draft={draft}>
        {setup ? null : (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Who picks the jobs?</legend>
            <RadioGroup
              value={value.mode}
              onValueChange={(mode) => set({ mode: mode as Settings["autopilot"]["mode"] })}
              className="grid gap-3 sm:grid-cols-2"
            >
              <ChoiceCard
                id="mode-autopilot"
                control={<RadioGroupItem id="mode-autopilot" value="autopilot" />}
                title="Autopilot"
                description="The agent picks matching jobs every morning and drafts the emails."
              />
              <ChoiceCard
                id="mode-manual"
                control={<RadioGroupItem id="mode-manual" value="manual" />}
                title="I’ll pick jobs"
                description="You select jobs; Vouch finds people and drafts the emails."
              />
            </RadioGroup>
          </fieldset>
        )}

        <TagInput
          id="target-roles"
          label="Target roles"
          values={value.targetRoles}
          max={20}
          onChange={(targetRoles) => set({ targetRoles })}
        />
        <TagInput
          id="locations"
          label="Preferred locations"
          values={value.locations}
          max={20}
          onChange={(locations) => set({ locations })}
        />
        <SwitchRow
          id="remote-ok"
          label="Include remote roles"
          checked={value.remote}
          onChange={(remote) => set({ remote })}
        />

        <div className="space-y-3">
          <div className="flex justify-between">
            <Label id="min-score-label">Minimum match score</Label>
            <span className="num text-sm">{value.minScore}%</span>
          </div>
          <Slider
            aria-labelledby="min-score-label"
            min={0}
            max={100}
            step={5}
            value={[value.minScore]}
            onValueChange={([minScore]) => set({ minScore: minScore ?? 70 })}
          />
        </div>

        <SelectField
          id="max-runs"
          label="Most runs per day"
          help={`Your plan allows ${planRuns}.`}
          value={value.maxRunsPerDay === null ? "plan" : String(Math.min(value.maxRunsPerDay, planRuns))}
          options={[
            { value: "plan", label: "As many as my plan allows" },
            ...Array.from({ length: planRuns }, (_, i) => ({
              value: String(i + 1),
              label: String(i + 1),
            })),
          ]}
          onChange={(v) => set({ maxRunsPerDay: v === "plan" ? null : Number(v) })}
        />
      </SaveForm>
      {setup ? null : <StopEverything />}
    </>
  );
}
