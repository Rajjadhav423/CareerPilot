"use client";

import { useEffect, useRef, useState } from "react";
import { Link2, Loader2, Mail, Sparkles } from "lucide-react";
import { useAuth } from "@clerk/nextjs";

import { ApiError } from "@/lib/api/client";
import { importJobFromUrl, type Job, type WorkMode } from "@/lib/api/jobs";
import { isValidEmailAddress } from "@/lib/email/placeholders";
import { useCreateJob, useUpdateJob } from "@/lib/jobs/use-jobs";
import { ComposeEmailDialog, contactEmailOf } from "@/components/applications/compose-email-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { SectionMessage } from "@/components/ui/section-message";
import { Select } from "@/components/ui/select";
import { TextField } from "@/components/ui/text-field";
import { Textarea } from "@/components/ui/textarea";

type FormState = {
  title: string;
  company: string;
  location: string;
  workMode: "" | WorkMode;
  jobUrl: string;
  description: string;
  /** HR / recruiter email from the post; kept in the job's notes so emailing later can use it */
  hrEmail: string;
};

const EMPTY: FormState = { title: "", company: "", location: "", workMode: "", jobUrl: "", description: "", hrEmail: "" };

function validate(form: FormState): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!form.title.trim()) errors.title = "Enter the job title";
  if (!form.company.trim()) errors.company = "Enter the company";
  if (form.jobUrl.trim() && !/^https?:\/\/\S+$/.test(form.jobUrl.trim())) {
    errors.jobUrl = "Enter a full link starting with https://";
  }
  if (form.hrEmail.trim() && !isValidEmailAddress(form.hrEmail.trim())) {
    errors.hrEmail = "Enter one email address, e.g. hr@company.com";
  }
  return errors;
}

type ScrapeState = "idle" | "loading" | "done" | "error";

/** A saved job as the form's starting values. */
function fromJob(job: Job): FormState {
  return {
    title: job.title, company: job.company, location: job.location ?? "", workMode: job.workMode ?? "",
    jobUrl: job.jobUrl ?? "", description: job.description ?? "", hrEmail: contactEmailOf(job),
  };
}

const HR_EMAIL_LINE = /^HR email:.*$/m;

/** The job's notes with the "HR email: …" line set (or removed when blank); the rest of the notes is kept. */
function notesWithHrEmail(notes: string | null | undefined, hrEmail: string): string | null {
  const line = hrEmail ? `HR email: ${hrEmail}` : "";
  const current = notes ?? "";
  const next = HR_EMAIL_LINE.test(current)
    ? current.replace(HR_EMAIL_LINE, line)
    : [current, line].filter((part) => part.trim()).join("\n");
  return next.replace(/\n{3,}/g, "\n\n").trim() || null;
}

type AddJobDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Edit this job instead of adding one: the form starts with its details and saves changes to it */
  job?: Job;
  /** A job link to fill the form from as soon as the dialog opens (Home's "paste a link" box) */
  initialLink?: string;
};

/**
 * Add a job to the board (it starts in "Saved"; paste a LinkedIn link to auto-fill), or with `job`, edit one:
 * title, company, location, work mode, link, description and HR email.
 */
export function AddJobDialog({ open, onOpenChange, job, initialLink }: AddJobDialogProps) {
  const editing = !!job;
  const [form, setForm] = useState<FormState>(() => (job ? fromJob(job) : EMPTY));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [scrapeState, setScrapeState] = useState<ScrapeState>("idle");
  const [scrapeError, setScrapeError] = useState<string | null>(null);
  const [linkedinUrl, setLinkedinUrl] = useState(initialLink ?? "");
  const scrapeAbortRef = useRef<AbortController | null>(null);
  const [usedAi, setUsedAi] = useState(false);
  /** Which button saved: true for "Add & email HR" (for its spinner) */
  const [savingToEmail, setSavingToEmail] = useState(false);
  /** The job just saved with "Add & email HR": its email opens next, to this address */
  const [emailJob, setEmailJob] = useState<{ job: Job; to: string } | null>(null);
  const createJob = useCreateJob();
  const updateJob = useUpdateJob();
  const saving = editing ? updateJob.isPending : createJob.isPending;
  const { getToken } = useAuth();

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    if (errors[key]) {
      setErrors((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  }

  function close(nextOpen: boolean) {
    onOpenChange(nextOpen);
    if (!nextOpen) {
      setForm(job ? fromJob(job) : EMPTY);
      setErrors({});
      setScrapeState("idle");
      setScrapeError(null);
      setLinkedinUrl("");
      setUsedAi(false);
      createJob.reset();
      updateJob.reset();
    }
  }

  async function scrapeUrl(link = linkedinUrl) {
    const url = link.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      setScrapeError("Enter a full URL starting with https://");
      return;
    }
    setScrapeError(null);
    setScrapeState("loading");

    // Cancel any in-flight request
    scrapeAbortRef.current?.abort();
    const controller = new AbortController();
    scrapeAbortRef.current = controller;

    try {
      const data = await importJobFromUrl(url, await getToken(), controller.signal);
      // Auto-fill the form — only overwrite blank fields so user data isn't lost
      setForm((prev) => ({
        title: prev.title || data.title || "",
        company: prev.company || data.company || "",
        location: prev.location || data.location || "",
        workMode: prev.workMode || data.workMode,
        jobUrl: prev.jobUrl || data.jobUrl || url,
        description: prev.description || data.description || "",
        hrEmail: prev.hrEmail || data.hrEmail || "",
      }));
      setUsedAi(!!data.ai);
      setScrapeState("done");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setScrapeError(err instanceof ApiError ? err.message : "Network error — could not reach the server.");
      setScrapeState("error");
    }
  }

  // A link handed in from outside: start reading it right away (after render, so no state is set during it)
  const startedLink = useRef<string | null>(null);
  useEffect(() => {
    if (!open || !initialLink || startedLink.current === initialLink) return;
    startedLink.current = initialLink;
    void Promise.resolve().then(() => scrapeUrl(initialLink));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per link handed in
  }, [open, initialLink]);

  /** Saves the job; with `thenEmail`, opens the application email to the HR address right after. */
  function save(thenEmail: boolean) {
    const found = validate(form);
    if (thenEmail && !form.hrEmail.trim()) found.hrEmail = "Add the email to send the application to";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const hrEmail = form.hrEmail.trim();
    setSavingToEmail(thenEmail);
    if (job) {
      // The API leaves null fields unchanged and clears empty ones, so a field emptied here is sent as ""
      const input = {
        title: form.title.trim(),
        company: form.company.trim(),
        location: form.location.trim(),
        workMode: form.workMode,
        jobUrl: form.jobUrl.trim(),
        description: form.description,
        notes: notesWithHrEmail(job.notes, hrEmail) ?? "",
      };
      updateJob.mutate({ id: job.id, input }, {
        onSuccess: (saved) => {
          close(false);
          if (thenEmail) setEmailJob({ job: saved, to: hrEmail });
        },
        onError: (error) => {
          if (error instanceof ApiError) setErrors(error.fieldErrors);
        },
      });
      return;
    }
    createJob.mutate(
      {
        title: form.title,
        company: form.company,
        location: form.location || null,
        workMode: form.workMode || null,
        jobUrl: form.jobUrl || null,
        description: form.description || null,
        notes: hrEmail ? `HR email: ${hrEmail}` : null,
      },
      {
        onSuccess: (job) => {
          close(false);
          if (thenEmail) setEmailJob({ job, to: hrEmail });
        },
        onError: (error) => {
          if (error instanceof ApiError) setErrors(error.fieldErrors);
        },
      },
    );
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    save(false);
  }

  const saveError = editing ? updateJob.error : createJob.error;
  const serverError = saveError instanceof ApiError ? saveError.message : saveError ? "Unexpected error." : null;

  return (
    <>
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit job" : "Add a job"}</DialogTitle>
            <DialogDescription>
              {editing ? "Fix the title, company, link, description or HR email. Its status and emails stay as they are."
                : "It goes into the Saved column of your board."}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-4">
            {serverError && Object.keys(errors).length === 0 && (
              <SectionMessage appearance="error" title="Couldn't save the job">
                {serverError}
              </SectionMessage>
            )}

            {/* ── LinkedIn / job-post URL auto-fill (adding only) ─────── */}
            {!editing && (
            <div className="flex flex-col gap-2 rounded-md border border-border bg-surface-raised p-3">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-brand" />
                Auto-fill from URL
              </p>
              <p className="text-xs text-subtlest">
                Paste a LinkedIn job post or any job-listing URL — we&apos;ll fill in the details for you.
              </p>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-subtlest" />
                  <input
                    id="linkedin-url"
                    type="url"
                    inputMode="url"
                    placeholder="https://linkedin.com/jobs/view/…"
                    value={linkedinUrl}
                    onChange={(e) => {
                      setLinkedinUrl(e.target.value);
                      setScrapeState("idle");
                      setScrapeError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void scrapeUrl();
                      }
                    }}
                    className="w-full rounded-sm border border-border-input bg-input py-1.5 pr-3 pl-8 text-sm text-foreground outline-none placeholder:text-subtlest hover:bg-input-hovered focus:border-focus focus:ring-1 focus:ring-focus aria-[invalid=true]:border-danger-bold"
                    aria-label="Job posting URL to auto-fill from"
                    aria-invalid={scrapeState === "error"}
                    aria-describedby={scrapeState === "error" ? "scrape-error" : undefined}
                  />
                </div>
                <Button
                  type="button"
                  variant="subtle"
                  size="compact"
                  isLoading={scrapeState === "loading"}
                  disabled={!linkedinUrl.trim() || scrapeState === "loading"}
                  onClick={() => void scrapeUrl()}
                >
                  {scrapeState === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {scrapeState === "done" ? "Re-fill" : "Auto-fill"}
                </Button>
              </div>
              {scrapeState === "error" && scrapeError && (
                <p id="scrape-error" className="text-xs text-danger-text" role="alert">
                  {scrapeError}
                </p>
              )}
              {scrapeState === "done" && (
                <p className="text-xs text-success-text" role="status">
                  ✓ Details filled in{usedAi ? " by AI" : ""}
                  {form.hrEmail ? " and an HR email found" : ""} — review and edit as needed.
                </p>
              )}
            </div>
            )}

            <Field htmlFor="job-title" label="Job title" required error={errors.title}>
              <TextField
                id="job-title"
                autoFocus
                placeholder="e.g. Backend Engineer"
                value={form.title}
                onChange={(e) => update("title", e.target.value)}
                aria-invalid={!!errors.title}
                aria-describedby={errors.title ? "job-title-error" : undefined}
                maxLength={200}
              />
            </Field>

            <Field htmlFor="job-company" label="Company" required error={errors.company}>
              <TextField
                id="job-company"
                placeholder="e.g. CRED"
                value={form.company}
                onChange={(e) => update("company", e.target.value)}
                aria-invalid={!!errors.company}
                aria-describedby={errors.company ? "job-company-error" : undefined}
                maxLength={200}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field htmlFor="job-location" label="Location">
                <TextField
                  id="job-location"
                  placeholder="e.g. Bengaluru"
                  value={form.location}
                  onChange={(e) => update("location", e.target.value)}
                  maxLength={200}
                />
              </Field>
              <Field htmlFor="job-work-mode" label="Work mode">
                <Select
                  id="job-work-mode"
                  value={form.workMode}
                  onChange={(e) => update("workMode", e.target.value as FormState["workMode"])}
                >
                  <option value="">Not specified</option>
                  <option value="ONSITE">On-site</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="REMOTE">Remote</option>
                </Select>
              </Field>
            </div>

            <Field htmlFor="job-hr-email" label="HR / recruiter email"
              hint="Where to send your application. Found in the post when it has one." error={errors.hrEmail}>
              <TextField
                id="job-hr-email"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="e.g. hr@company.com"
                value={form.hrEmail}
                onChange={(e) => update("hrEmail", e.target.value)}
                aria-invalid={!!errors.hrEmail}
                aria-describedby={errors.hrEmail ? "job-hr-email-error" : undefined}
                maxLength={254}
              />
            </Field>

            <Field htmlFor="job-url" label="Job posting link" hint="Where you found it or where to apply" error={errors.jobUrl}>
              <TextField
                id="job-url"
                type="url"
                inputMode="url"
                placeholder="https://"
                value={form.jobUrl}
                onChange={(e) => update("jobUrl", e.target.value)}
                aria-invalid={!!errors.jobUrl}
                aria-describedby={errors.jobUrl ? "job-url-error" : undefined}
                maxLength={2048}
              />
            </Field>

            <Field htmlFor="job-description" label="Job description" hint="Paste it here; it's used later for matching your profile">
              <Textarea
                id="job-description"
                rows={5}
                value={form.description}
                onChange={(e) => update("description", e.target.value)}
                maxLength={20000}
              />
            </Field>
          </DialogBody>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="subtle">Cancel</Button>
            </DialogClose>
            <Button type="submit" variant={form.hrEmail.trim() ? "default" : "primary"}
              isLoading={saving && !savingToEmail}>
              {editing ? "Save changes" : "Add job"}
            </Button>
            {form.hrEmail.trim() && (
              <Button type="button" variant="primary" disabled={saving}
                isLoading={saving && savingToEmail} onClick={() => save(true)}>
                <Mail /> {editing ? "Save & email HR" : <>Add &amp; email HR</>}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    {emailJob && (
      <ComposeEmailDialog job={emailJob.job} initialTo={emailJob.to} open
        onOpenChange={(next) => !next && setEmailJob(null)} />
    )}
    </>
  );
}
