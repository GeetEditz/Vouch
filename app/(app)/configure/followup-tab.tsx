"use client";

import { SaveForm, SelectField, SwitchRow, useDraft } from "@/components/app/form-bits";
import { FOLLOWUP_AFTER_DAYS, type Settings } from "@/lib/settings";

import { saveSettings } from "./actions";

const save = (value: Settings["followup"]) => saveSettings({ section: "followup", value });

export function FollowupTab({
  initial,
  planFollowups,
}: {
  initial: Settings["followup"];
  planFollowups: number;
}) {
  const draft = useDraft(initial, save);
  const { value, set } = draft;

  return (
    <SaveForm draft={draft}>
      <SwitchRow
        id="followups-enabled"
        label="Send follow-ups"
        help="Sent in the same Gmail thread, and cancelled as soon as anyone at that company replies."
        checked={value.enabled}
        onChange={(enabled) => set({ enabled })}
      />
      <SelectField
        id="followup-after"
        label="If no reply after"
        value={String(value.afterDays)}
        options={FOLLOWUP_AFTER_DAYS.map((d) => ({ value: String(d), label: `${d} ${d === 1 ? "day" : "days"}` }))}
        onChange={(v) => set({ afterDays: Number(v) as Settings["followup"]["afterDays"] })}
      />
      <SelectField
        id="followup-max"
        label="Most follow-ups per contact"
        help={planFollowups < 2 ? "Two follow-ups need a paid plan." : undefined}
        value={String(value.maxPerContact)}
        options={[
          { value: "1", label: "1" },
          { value: "2", label: "2", disabled: planFollowups < 2 },
        ]}
        onChange={(v) => set({ maxPerContact: v === "2" ? 2 : 1 })}
      />
      <p className="text-sm">Edit the follow-up message under the Templates tab.</p>
    </SaveForm>
  );
}
