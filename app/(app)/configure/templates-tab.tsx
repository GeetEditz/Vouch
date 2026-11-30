"use client";

import { Send } from "lucide-react";
import { useRef } from "react";

import { SaveForm, SwitchRow, useDraft } from "@/components/app/form-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { renderTemplate, unknownVariables } from "@/lib/template-render";
import { OPT_OUT_LINE, TEMPLATE_VARIABLES, type TemplateVariable } from "@/lib/templates";

import { saveTemplates } from "./actions";

export type TemplateValue = {
  subject: string;
  body: string;
  attachResume: boolean;
  aiPersonalise: boolean;
};
type Value = { referral: TemplateValue; followup: TemplateValue };

const save = (value: Value) =>
  saveTemplates([
    { kind: "referral", ...value.referral },
    { kind: "followup", ...value.followup },
  ]);

function Editor({
  kind,
  title,
  value,
  onChange,
  sample,
  aiEmail,
}: {
  kind: "referral" | "followup";
  title: string;
  value: TemplateValue;
  onChange: (next: TemplateValue) => void;
  sample: Record<TemplateVariable, string>;
  aiEmail: boolean;
}) {
  const subject = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLTextAreaElement>(null);
  const lastFocused = useRef<"subject" | "body">("body");
  const unknown = unknownVariables(`${value.subject}\n${value.body}`);

  const insert = (variable: string) => {
    const field = lastFocused.current;
    const element = field === "subject" ? subject.current : body.current;
    if (!element) return;
    const start = element.selectionStart ?? element.value.length;
    const end = element.selectionEnd ?? start;
    const token = `{{${variable}}}`;
    onChange({ ...value, [field]: element.value.slice(0, start) + token + element.value.slice(end) });
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(start + token.length, start + token.length);
    });
  };

  return (
    <section aria-labelledby={`${kind}-title`} className="space-y-4">
      <h2 id={`${kind}-title`} className="font-semibold">
        {title}
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="space-y-2">
            <Label htmlFor={`${kind}-subject`}>Subject</Label>
            <Input
              id={`${kind}-subject`}
              ref={subject}
              value={value.subject}
              onFocus={() => (lastFocused.current = "subject")}
              onChange={(e) => onChange({ ...value, subject: e.target.value })}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${kind}-body`}>Message</Label>
            <Textarea
              id={`${kind}-body`}
              ref={body}
              className="min-h-56"
              value={value.body}
              aria-describedby={unknown.length ? `${kind}-unknown` : undefined}
              onFocus={() => (lastFocused.current = "body")}
              onChange={(e) => onChange({ ...value, body: e.target.value })}
            />
          </div>
          {unknown.length ? (
            <p id={`${kind}-unknown`} role="alert" className="text-sm text-destructive-text">
              Unknown variable: {unknown.map((name) => `{{${name}}}`).join(", ")}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-1" aria-label="Insert a variable" role="group">
            {TEMPLATE_VARIABLES.map((variable) => (
              <Button
                key={variable}
                type="button"
                variant="outline"
                size="xs"
                className="num"
                onClick={() => insert(variable)}
              >
                {`{{${variable}}}`}
              </Button>
            ))}
          </div>
        </div>

        <div className="min-w-0 rounded-xl border bg-card p-4 text-sm">
          <p className="mb-2 text-xs text-muted-foreground">Preview with sample data</p>
          <p className="font-semibold break-words">{renderTemplate(value.subject, sample)}</p>
          <p className="mt-3 break-words whitespace-pre-wrap">{renderTemplate(value.body, sample)}</p>
          <p className="mt-3 text-muted-foreground">{OPT_OUT_LINE}</p>
        </div>
      </div>

      {kind === "referral" ? (
        <>
          <SwitchRow
            id="attach-resume"
            label="Attach resume PDF"
            checked={value.attachResume}
            onChange={(attachResume) => onChange({ ...value, attachResume })}
          />
          {aiEmail ? (
            <SwitchRow
              id="ai-personalise"
              label="Let AI lightly personalise each email"
              help="Keeps your meaning, 120 words or fewer, no flattery, no invented facts."
              checked={value.aiPersonalise}
              onChange={(aiPersonalise) => onChange({ ...value, aiPersonalise })}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Vary wording: write choices like <span className="num">{"{Hi|Hello}"}</span> and each
              email picks one.
            </p>
          )}
        </>
      ) : null}
    </section>
  );
}

export function TemplatesTab({
  initial,
  sample,
  aiEmail,
}: {
  initial: Value;
  sample: Record<TemplateVariable, string>;
  aiEmail: boolean;
}) {
  const draft = useDraft(initial, save);

  return (
    <SaveForm draft={draft}>
      <Editor
        kind="referral"
        title="Referral request"
        value={draft.value.referral}
        onChange={(referral) => draft.set({ referral })}
        sample={sample}
        aiEmail={aiEmail}
      />
      <div className="border-t pt-6">
        <Editor
          kind="followup"
          title="Follow-up"
          value={draft.value.followup}
          onChange={(followup) => draft.set({ followup })}
          sample={sample}
          aiEmail={aiEmail}
        />
      </div>
      <div>
        <Button type="button" variant="outline" disabled aria-describedby="test-email-note">
          <Send aria-hidden />
          Send test email to myself
        </Button>
        <p id="test-email-note" className="mt-1 text-sm text-muted-foreground">
          Available once Gmail sending is built.
        </p>
      </div>
    </SaveForm>
  );
}
