"use client";

import { SaveForm, SelectField, SwitchRow, TextField, useDraft } from "@/components/app/form-bits";
import type { Settings } from "@/lib/settings";

import { saveSettings } from "./actions";

const save = (value: Settings["outreach"]) => saveSettings({ section: "outreach", value });

export function OutreachTab({ initial, planCap }: { initial: Settings["outreach"]; planCap: number }) {
  const draft = useDraft(initial, save);
  const { value, set } = draft;

  return (
    <SaveForm draft={draft}>
      <p className="rounded-lg border bg-card p-4 text-sm">
        Every email waits in Activity until you approve it. Once approved it is really sent from your Gmail, within the hours below.
      </p>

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

      <SwitchRow
        id="email-summary"
        label="Email me the evening summary"
        help="Sent from your Gmail to your own address at about 19:30, on days with something to report."
        checked={value.emailSummary}
        onChange={(emailSummary) => set({ emailSummary })}
      />

      <fieldset className="space-y-4">
        <legend className="mb-2 text-sm font-medium">Extra line by role (optional)</legend>
        <TextField
          id="manager-line"
          label="For managers and leads"
          help="Added before your sign-off. Leave empty for none."
          maxLength={200}
          value={value.managerLine}
          onChange={(e) => set({ managerLine: e.target.value })}
        />
        <TextField
          id="recruiter-line"
          label="For recruiters"
          maxLength={200}
          value={value.recruiterLine}
          onChange={(e) => set({ recruiterLine: e.target.value })}
        />
      </fieldset>
    </SaveForm>
  );
}
