"use client";

import { FileText, Upload } from "lucide-react";
import { useRef, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { uploadResume } from "./actions";

export function ResumeCard({ fileName, viewUrl }: { fileName: string | null; viewUrl: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  const upload = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("The PDF must be 5 MB or smaller.");
      return;
    }
    const form = new FormData();
    form.set("resume", file);
    startTransition(async () => {
      const result = await uploadResume(form);
      if (result.ok) toast.success("Resume uploaded");
      else toast.error(result.error);
      if (input.current) input.current.value = "";
    });
  };

  return (
    <section aria-labelledby="resume" className="rounded-xl border bg-card p-6">
      <h2 id="resume" className="font-semibold">
        Resume
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <FileText className="size-5 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1 basis-40 text-sm break-words">{fileName ?? "No resume uploaded yet."}</p>
        {viewUrl ? (
          <Button asChild variant="outline" size="sm">
            <a href={viewUrl} target="_blank" rel="noopener noreferrer">
              View
            </a>
          </Button>
        ) : null}
        <input
          ref={input}
          type="file"
          accept="application/pdf"
          className="sr-only"
          tabIndex={-1}
          aria-label="Resume PDF"
          onChange={(e) => upload(e.target.files?.[0])}
        />
        <Button size="sm" disabled={pending} onClick={() => input.current?.click()}>
          <Upload aria-hidden />
          {pending ? "Uploading…" : fileName ? "Replace" : "Upload PDF"}
        </Button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Reading details from the PDF isn’t built yet, so fill them in below.
      </p>
    </section>
  );
}
