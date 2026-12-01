"use client";

import { Loader2, Play } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ChoiceCard } from "@/app/(app)/configure/choice-card";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Settings } from "@/lib/settings";

import { finishOnboarding } from "./actions";

type Mode = Settings["autopilot"]["mode"];

export function StartAgent({ initial, summary }: { initial: Mode; summary: string }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [pending, startTransition] = useTransition();

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Who picks the jobs?</legend>
        <RadioGroup value={mode} onValueChange={(v) => setMode(v as Mode)} className="grid gap-3 sm:grid-cols-2">
          <ChoiceCard
            id="start-autopilot"
            control={<RadioGroupItem id="start-autopilot" value="autopilot" />}
            title="Autopilot"
            description="The agent picks matching jobs every morning and drafts the emails."
          />
          <ChoiceCard
            id="start-manual"
            control={<RadioGroupItem id="start-manual" value="manual" />}
            title="I’ll pick jobs"
            description="You select jobs; Vouch finds people and drafts the emails."
          />
        </RadioGroup>
      </fieldset>
      {mode === "autopilot" ? <p className="text-sm">{summary}</p> : null}
      <p className="text-sm text-muted-foreground">
        Gmail sending and daily Autopilot aren’t built yet, so nothing will be sent.
      </p>
      <Button
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await finishOnboarding(mode);
            if (result && !result.ok) toast.error(result.error);
          })
        }
      >
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />}
        Finish setup
      </Button>
    </div>
  );
}
