"use client";

import type { z } from "zod";

import { SaveForm, SwitchRow, TagInput, TextField, useDraft } from "@/components/app/form-bits";
import type { talentSchema } from "@/lib/profile";

import { saveTalent } from "./actions";

type Talent = z.output<typeof talentSchema>;

const TEXT_FIELDS = [
  ["currentCtc", "Current CTC"],
  ["expectedCtc", "Expected CTC"],
  ["noticePeriod", "Notice period"],
  ["currentLocation", "Current location"],
  ["phone", "Phone (optional)"],
  ["availability", "Availability"],
] as const;

export function TalentForm({ initial, proposed }: { initial: Talent; proposed?: Talent }) {
  const draft = useDraft(initial, saveTalent, proposed);
  const { value, set } = draft;

  return (
    <SaveForm draft={draft}>
      <div className="grid gap-4 sm:grid-cols-2">
        {TEXT_FIELDS.map(([key, label]) => (
          <TextField
            key={key}
            id={`talent-${key}`}
            label={label}
            type={key === "phone" ? "tel" : "text"}
            value={value[key]}
            onChange={(e) => set({ [key]: e.target.value })}
          />
        ))}
      </div>
      <SwitchRow
        id="open-to-relocation"
        label="Open to relocation"
        checked={value.openToRelocation}
        onChange={(openToRelocation) => set({ openToRelocation })}
      />
      <TagInput
        id="preferred-locations"
        label="Preferred locations"
        values={value.preferredLocations}
        max={20}
        onChange={(preferredLocations) => set({ preferredLocations })}
      />
    </SaveForm>
  );
}
