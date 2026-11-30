"use client";

import { Plus, Trash2 } from "lucide-react";
import { SaveForm, TagInput, TextField, useDraft } from "@/components/app/form-bits";
import { Button } from "@/components/ui/button";
import type { Details } from "@/lib/resume/proposal";

import { saveDetails } from "./actions";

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

/** Skills the resume only mentions lightly. They count half until promoted. */
function FamiliarSkills({
  familiar,
  onPromote,
  onRemove,
}: {
  familiar: string[];
  onPromote: (skill: string) => void;
  onRemove: (skill: string) => void;
}) {
  if (!familiar.length) return null;
  return (
    <fieldset>
      <legend className="text-sm font-medium">Familiar with</legend>
      <p className="mt-1 text-sm text-muted-foreground">These count half as much as your skills when matching.</p>
      <ul className="mt-2 divide-y border-y">
        {familiar.map((skill) => (
          <li key={skill} className="flex flex-wrap items-center gap-2 py-1.5 text-sm">
            <span className="min-w-0 flex-1 break-words">{skill}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => onPromote(skill)}>
              Add to skills<span className="sr-only">: {skill}</span>
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${skill}`} onClick={() => onRemove(skill)}>
              <Trash2 aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

export function DetailsForm({ initial, proposed }: { initial: Details; proposed?: Details }) {
  const draft = useDraft(initial, saveDetails, proposed);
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
          step={0.1}
          value={basics.experienceYears ?? ""}
          help="Full-time work. Internships are counted separately."
          onChange={(e) =>
            setBasics({ experienceYears: e.target.value === "" ? null : e.target.valueAsNumber })
          }
        />
        <TextField
          id="internship"
          label="Months of internships"
          type="number"
          inputMode="numeric"
          min={0}
          max={600}
          step={1}
          value={basics.internshipMonths}
          help="Six or more counts for fresher and 0–1 year roles."
          onChange={(e) => setBasics({ internshipMonths: Math.max(0, Math.trunc(e.target.valueAsNumber || 0)) })}
        />
      </div>

      <TagInput
        id="skills"
        label="Skills"
        values={background.skills}
        onChange={(skills) => setBackground({ skills })}
      />
      <FamiliarSkills
        familiar={background.familiarSkills}
        onPromote={(skill) =>
          setBackground({
            familiarSkills: background.familiarSkills.filter((s) => s !== skill),
            skills: [...new Set([...background.skills, skill])],
          })
        }
        onRemove={(skill) => setBackground({ familiarSkills: background.familiarSkills.filter((s) => s !== skill) })}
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
