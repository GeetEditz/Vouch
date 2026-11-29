"use client";

import { Plus, Trash2 } from "lucide-react";
import type { z } from "zod";

import { SaveForm, TagInput, TextField, useDraft } from "@/components/app/form-bits";
import { Button } from "@/components/ui/button";
import type { backgroundSchema, basicsSchema, linksSchema } from "@/lib/profile";

import { saveDetails } from "./actions";

export type Details = {
  basics: z.output<typeof basicsSchema>;
  background: z.output<typeof backgroundSchema>;
  links: z.output<typeof linksSchema>;
};

/** A short list of rows with the same text fields. */
function Rows<T extends Record<string, string>>({
  legend,
  addLabel,
  fields,
  rows,
  onChange,
}: {
  legend: string;
  addLabel: string;
  fields: { key: keyof T & string; label: string }[];
  rows: T[];
  onChange: (rows: T[]) => void;
}) {
  const empty = () => Object.fromEntries(fields.map((f) => [f.key, ""])) as T;

  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      {rows.map((row, index) => (
        <div key={index} className="flex flex-wrap items-end gap-2 border-b pb-3">
          {fields.map((field) => (
            <TextField
              key={field.key}
              id={`${legend}-${index}-${field.key}`}
              label={field.label}
              className="min-w-40 flex-1"
              value={row[field.key]}
              onChange={(e) =>
                onChange(rows.map((r, i) => (i === index ? { ...r, [field.key]: e.target.value } : r)))
              }
            />
          ))}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${legend.toLowerCase()} entry ${index + 1}`}
            onClick={() => onChange(rows.filter((_, i) => i !== index))}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...rows, empty()])}>
        <Plus aria-hidden />
        {addLabel}
      </Button>
    </fieldset>
  );
}

export function DetailsForm({ initial }: { initial: Details }) {
  const draft = useDraft(initial, saveDetails);
  const { basics, background, links } = draft.value;
  const setBasics = (changes: Partial<Details["basics"]>) => draft.set({ basics: { ...basics, ...changes } });
  const setBackground = (changes: Partial<Details["background"]>) =>
    draft.set({ background: { ...background, ...changes } });
  const setLinks = (changes: Partial<Details["links"]>) => draft.set({ links: { ...links, ...changes } });

  return (
    <SaveForm draft={draft}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="full-name"
          label="Full name"
          name="name"
          autoComplete="name"
          required
          value={basics.fullName}
          onChange={(e) => setBasics({ fullName: e.target.value })}
        />
        <TextField
          id="headline"
          label="Headline"
          value={basics.headline}
          onChange={(e) => setBasics({ headline: e.target.value })}
        />
        <TextField
          id="experience"
          label="Years of experience"
          type="number"
          inputMode="decimal"
          min={0}
          max={60}
          step={0.5}
          value={basics.experienceYears ?? ""}
          onChange={(e) =>
            setBasics({ experienceYears: e.target.value === "" ? null : e.target.valueAsNumber })
          }
        />
      </div>

      <TagInput
        id="skills"
        label="Skills"
        values={background.skills}
        onChange={(skills) => setBackground({ skills })}
      />

      <Rows
        legend="Work history"
        addLabel="Add role"
        fields={[
          { key: "title", label: "Title" },
          { key: "company", label: "Company" },
          { key: "period", label: "Period (e.g. 2023 – Present)" },
        ]}
        rows={background.work}
        onChange={(work) => setBackground({ work })}
      />
      <Rows
        legend="Education"
        addLabel="Add education"
        fields={[
          { key: "degree", label: "Degree" },
          { key: "school", label: "School" },
          { key: "year", label: "Year" },
        ]}
        rows={background.education}
        onChange={(education) => setBackground({ education })}
      />

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-medium">Links</legend>
        {(
          [
            ["linkedin", "LinkedIn"],
            ["github", "GitHub"],
            ["portfolio", "Portfolio"],
          ] as const
        ).map(([key, label]) => (
          <TextField
            key={key}
            id={`link-${key}`}
            label={label}
            type="url"
            inputMode="url"
            spellCheck={false}
            placeholder="https://…"
            value={links[key]}
            onChange={(e) => setLinks({ [key]: e.target.value })}
          />
        ))}
      </fieldset>
    </SaveForm>
  );
}
