"use client";

import { SaveForm, SelectField, SwitchRow, useDraft } from "@/components/app/form-bits";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AUTO_REPLY_CATEGORIES,
  REPLY_DELAY_MINUTES,
  type AutoReplyCategory,
  type Settings,
} from "@/lib/settings";

import { saveSettings } from "./actions";
import { ChoiceCard } from "./choice-card";

const CATEGORIES: Record<AutoReplyCategory, [title: string, description: string]> = {
  talent_details: ["Talent details", "CTC, location, relocation, notice period, experience, skills, phone"],
  email_source: ["Email source", "How you got their contact"],
  application_next_step: ["Application next step", "Referral link, careers page, ATS, portal"],
  resume: ["Resume / CV", "Requests for your resume"],
  job_details: ["Job details", "Job ID, requisition ID, posting link, role"],
  connect_further: ["Connect further", "LinkedIn, call or meeting"],
  confirmations: ["Confirmations", "Interest, fitment, receipt"],
  assessments: ["Assessments", "Acknowledge and confirm the timeline only; never attempted for you"],
};

const delayLabel = (m: number) => (m < 60 ? `${m} minutes` : `${m / 60} ${m === 60 ? "hour" : "hours"}`);

const save = (value: Settings["auto_reply"]) => saveSettings({ section: "auto_reply", value });

export function AutoReplyTab({ initial }: { initial: Settings["auto_reply"] }) {
  const draft = useDraft(initial, save);
  const { value, set } = draft;

  return (
    <SaveForm draft={draft}>
      <SwitchRow
        id="auto-reply-enabled"
        label="Let agent handle auto replies for email"
        help="Anything unclear, negative or outside your choices goes to “Needs you” instead."
        checked={value.enabled}
        onChange={(enabled) => set({ enabled })}
      />
      <SelectField
        id="reply-delay"
        label="Reply after"
        help="Wait this long after a recruiter message before the agent drafts and sends a reply."
        value={String(value.delayMinutes)}
        options={REPLY_DELAY_MINUTES.map((m) => ({ value: String(m), label: delayLabel(m) }))}
        onChange={(v) => set({ delayMinutes: Number(v) as Settings["auto_reply"]["delayMinutes"] })}
      />

      <SwitchRow
        id="share-ctc"
        label="Share CTC automatically when asked"
        help="Off: a reply with your current or expected CTC waits for your approval."
        checked={value.shareCtc}
        onChange={(shareCtc) => set({ shareCtc })}
      />
      <SwitchRow
        id="share-phone"
        label="Share phone number automatically when asked"
        help="Off: a reply with your phone number waits for your approval."
        checked={value.sharePhone}
        onChange={(sharePhone) => set({ sharePhone })}
      />

      <fieldset>
        <legend className="mb-2 text-sm font-medium">The agent may reply about</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {AUTO_REPLY_CATEGORIES.map((category) => (
            <ChoiceCard
              key={category}
              id={`category-${category}`}
              title={CATEGORIES[category][0]}
              description={CATEGORIES[category][1]}
              control={
                <Checkbox
                  id={`category-${category}`}
                  checked={value.categories[category]}
                  onCheckedChange={(on) =>
                    set({ categories: { ...value.categories, [category]: on === true } })
                  }
                />
              }
            />
          ))}
        </div>
      </fieldset>

      <section>
        <h2 className="text-sm font-medium">Reply snippets</h2>
        <p className="mt-1 mb-3 text-sm text-muted-foreground">
          What gets said for each topic. Values like {"{{notice_period}}"} come from your Profile.
        </p>
        <div className="divide-y rounded-xl border bg-card">
          {AUTO_REPLY_CATEGORIES.map((category) => (
            <details key={category} className="px-4 py-3">
              <summary className="cursor-pointer rounded-sm text-sm font-medium">
                {CATEGORIES[category][0]}
              </summary>
              <Label htmlFor={`snippet-${category}`} className="sr-only">
                Snippet for {CATEGORIES[category][0]}
              </Label>
              <Textarea
                id={`snippet-${category}`}
                className="mt-2"
                value={value.snippets[category]}
                onChange={(e) =>
                  set({ snippets: { ...value.snippets, [category]: e.target.value } })
                }
              />
            </details>
          ))}
        </div>
      </section>
    </SaveForm>
  );
}
