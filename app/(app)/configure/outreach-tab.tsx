"use client";

import { SaveForm, SelectField, SwitchRow, TextField, useDraft } from "@/components/app/form-bits";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { OutreachMode } from "@/lib/outreach-mode";
import type { Settings } from "@/lib/settings";

import { saveSettings } from "./actions";
import { ChoiceCard } from "./choice-card";

const save = (value: Settings["outreach"]) => saveSettings({ section: "outreach", value });

export function OutreachTab({
  initial,
  planCap,
  fallback,
}: {
  initial: Settings["outreach"];
  planCap: number;
  /** The mode in force until the user picks one, and why. */
  fallback: { mode: OutreachMode; reason: string };
}) {
  const draft = useDraft(initial, save);
  const { value, set } = draft;

  return (
    <SaveForm draft={draft}>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Before an email goes out</legend>
        <RadioGroup
          value={value.mode ?? fallback.mode}
          aria-describedby="send-default"
          onValueChange={(mode) => set({ mode: mode === "review" ? "review" : "auto" })}
          className="grid gap-3 sm:grid-cols-2"
        >
          <ChoiceCard
            id="send-auto"
            control={<RadioGroupItem id="send-auto" value="auto" />}
            title="Send automatically"
            description="Emails go out within your window and limits."
          />
          <ChoiceCard
            id="send-review"
            control={<RadioGroupItem id="send-review" value="review" />}
            title="Review before sending"
            description="Drafts wait in Activity. Unapproved drafts expire after 48 hours."
          />
        </RadioGroup>
        <p id="send-default" className="mt-2 text-sm text-muted-foreground">
          {value.mode
            ? "You chose this."
            : `Default for you: ${fallback.mode === "review" ? "review" : "automatic"}, because ${fallback.reason}.`}
        </p>
      </fieldset>

      <SelectField
        id="contacts-per-company"
        label="Contacts per company"
        value={String(value.contactsPerCompany)}
        options={[1, 2, 3, 4].map((n) => ({ value: String(n), label: String(n) }))}
        onChange={(v) => set({ contactsPerCompany: Number(v) })}
      />

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Sending window, in your timezone</legend>
        <div className="flex flex-wrap gap-4">
          <TextField
            id="window-start"
            label="From"
            type="time"
            required
            className="w-36"
            value={value.windowStart}
            onChange={(e) => set({ windowStart: e.target.value })}
          />
          <TextField
            id="window-end"
            label="To"
            type="time"
            required
            className="w-36"
            value={value.windowEnd}
            onChange={(e) => set({ windowEnd: e.target.value })}
          />
        </div>
      </fieldset>

      <SwitchRow
        id="weekdays-only"
        label="Weekdays only"
        checked={value.weekdaysOnly}
        onChange={(weekdaysOnly) => set({ weekdaysOnly })}
      />

      <TextField
        id="daily-cap"
        label="Daily email cap"
        type="number"
        inputMode="numeric"
        min={1}
        max={40}
        required
        className="w-56"
        value={Number.isNaN(value.dailyEmailCap) ? "" : value.dailyEmailCap}
        onChange={(e) => set({ dailyEmailCap: e.target.valueAsNumber })}
        help={`Your plan sends at most ${planCap} a day. New Gmail connections warm up: 10, then 20.`}
      />

      <p className="text-sm">Emails are spaced 2 to 6 minutes apart, at random.</p>
    </SaveForm>
  );
}
