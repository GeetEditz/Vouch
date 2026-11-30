"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { createContext, use, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AgentDialog = { open: (url?: string) => void };

const AgentDialogContext = createContext<AgentDialog | null>(null);

export function useAgentDialog() {
  const context = use(AgentDialogContext);
  if (!context) throw new Error("useAgentDialog must be inside AgentDialogProvider");
  return context;
}

const schema = z.object({
  url: z.url({ protocol: /^https?$/, error: "Enter a full job link, starting with https://" }),
});

export function AgentDialogProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  // Opened from code rather than a DialogTrigger, so remember where to return focus.
  const opener = useRef<HTMLElement | null>(null);
  const [prefill, setPrefill] = useState("");
  const [value] = useState<AgentDialog>(() => ({
    open: (url) => {
      setPrefill(url ?? "");
      opener.current = document.activeElement as HTMLElement | null;
      setOpen(true);
    },
  }));
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    values: { url: prefill },
  });
  const error = form.formState.errors.url?.message;

  const submit = form.handleSubmit(() => {
    // Runs are not wired up yet; say so rather than pretending to start one.
    toast.info("Agent runs aren’t available yet. Nothing was started.");
  });

  return (
    <AgentDialogContext value={value}>
      {children}
      <Dialog
        open={isOpen}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setPrefill("");
            form.reset({ url: "" });
          }
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) => {
            if (!opener.current?.isConnected) return;
            event.preventDefault();
            opener.current.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Run the agent on a job</DialogTitle>
            <DialogDescription>
              Works with company careers pages, Greenhouse, Lever and Instahyre.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} noValidate className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="job-url">Job link</Label>
              <Input
                id="job-url"
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                placeholder="https://…"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "job-url-error" : undefined}
                {...form.register("url")}
              />
              {error ? (
                <p id="job-url-error" className="text-sm text-destructive-text">
                  {error}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <Button type="submit">Run agent</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AgentDialogContext>
  );
}

export function RunAgentButton(props: React.ComponentProps<typeof Button>) {
  const { open } = useAgentDialog();
  return <Button onClick={() => open()} {...props} />;
}
