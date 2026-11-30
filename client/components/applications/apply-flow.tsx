"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { ArrowLeft, ArrowRight, Bot, CloudUpload, FileText, Link2 } from "lucide-react";

import { ApplyFlowContext } from "@/lib/applications/apply-flow-context";
import { ApiError } from "@/lib/api/client";
import { getResume } from "@/lib/api/resumes";
import { importJobFromUrl, type Job } from "@/lib/api/jobs";
import { useDriveStatus, useSaveResumeToDrive } from "@/lib/drive/use-drive";
import { isValidEmailAddress } from "@/lib/email/placeholders";
import { useCreateJob } from "@/lib/jobs/use-jobs";
import { newRequestId } from "@/lib/resumes/editor";
import { useResumes } from "@/lib/resumes/use-resumes";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { ComposeEmailDialog } from "@/components/applications/compose-email-dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SectionMessage } from "@/components/ui/section-message";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Stepper } from "@/components/ui/stepper";
import { TextField } from "@/components/ui/text-field";

const STEPS = ["Job link", "Check job", "Resume", "Email"] as const;

/** Provides openApplyFlow() to the app and renders the flow when it's open. */
export function ApplyFlowProvider({ children }: { children: React.ReactNode }) {
  // A new key per opening starts the flow fresh; the link is what was pasted, if anything
  const [session, setSession] = useState<{ key: number; link: string } | null>(null);
  const counter = useRef(0);
  const openApplyFlow = useCallback((link?: string) => setSession({ key: ++counter.current, link: link ?? "" }), []);
  const controls = useMemo(() => ({ openApplyFlow }), [openApplyFlow]);

  return (
    <ApplyFlowContext value={controls}>
      {children}
      {session && <ApplyFlow key={session.key} initialLink={session.link} onClose={() => setSession(null)} />}
    </ApplyFlowContext>
  );
}

type JobForm = { title: string; company: string; location: string; jobUrl: string; description: string; hrEmail: string };
const EMPTY_JOB: JobForm = { title: "", company: "", location: "", jobUrl: "", description: "", hrEmail: "" };

/**
 * Apply to one job in a side panel: read the job from a link, check it and the HR email (it's saved to the board),
 * pick a resume (its PDF goes to Google Drive), then write and send the email with that resume attached.
 */
function ApplyFlow({ initialLink, onClose }: { initialLink: string; onClose: () => void }) {
  const { getToken } = useAuth();
  const [step, setStep] = useState(0);
  const [link, setLink] = useState(initialLink);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [form, setForm] = useState<JobForm>(EMPTY_JOB);
  const [formError, setFormError] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [resumeId, setResumeId] = useState<string | null>(null);
  const [resumeLink, setResumeLink] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const createJob = useCreateJob();
  const resumes = useResumes();
  const drive = useDriveStatus();
  const saveToDrive = useSaveResumeToDrive();
  const [requestId] = useState(newRequestId);
  const ownResumes = (resumes.data ?? []).filter((resume) => !resume.aiCopy);

  async function readLink(value = link) {
    const url = value.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      setReadError("Paste a full link starting with https://");
      return;
    }
    setReading(true);
    setReadError(null);
    try {
      const data = await importJobFromUrl(url, await getToken());
      setForm({
        title: data.title ?? "", company: data.company ?? "", location: data.location ?? "",
        jobUrl: data.jobUrl || url, description: data.description ?? "", hrEmail: data.hrEmail ?? "",
      });
      setStep(1);
    } catch (e) {
      setReadError(e instanceof ApiError ? e.message : "Couldn't read that link. Check it, or enter the details yourself.");
    } finally {
      setReading(false);
    }
  }

  // A pasted link is read as soon as the panel opens (after render, so no state is set during it)
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !initialLink) return;
    started.current = true;
    void Promise.resolve().then(() => readLink(initialLink));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, for the link the panel opened with
  }, [initialLink]);

  function saveJob() {
    const hrEmail = form.hrEmail.trim();
    if (!form.title.trim() || !form.company.trim()) return setFormError("Add the job title and company.");
    if (hrEmail && !isValidEmailAddress(hrEmail)) return setFormError("That HR email doesn't look right.");
    setFormError(null);
    createJob.mutate({
      title: form.title.trim(), company: form.company.trim(), location: form.location.trim() || null,
      jobUrl: form.jobUrl.trim() || null, description: form.description.trim() || null,
      notes: hrEmail ? `HR email: ${hrEmail}` : null, status: "PREPARING",
    }, {
      onSuccess: (saved) => {
        setJob(saved);
        setStep(2);
      },
      onError: (e) => setFormError(e instanceof ApiError ? e.message : "Couldn't save the job."),
    });
  }

  /** Saves the chosen resume as a PDF in Drive (its link goes into the email), then opens the email. */
  async function prepareResume() {
    if (!job) return;
    if (!resumeId) {
      setEmailOpen(true);
      return;
    }
    setPreparing(true);
    setResumeError(null);
    try {
      const resume = await getResume(resumeId, await getToken());
      const saved = await saveToDrive.mutateAsync({
        requestId, resumeId, templateId: resume.templateId, pageSize: resume.pageSize, data: resume.data,
        document: resume.document, fileName: `${resume.title} - ${job.company}`.slice(0, 150),
      });
      setResumeLink(saved.webViewLink ?? null);
      setStep(3);
      setEmailOpen(true);
    } catch (e) {
      setResumeError(e instanceof ApiError ? e.message : "Couldn't save the resume to Google Drive.");
    } finally {
      setPreparing(false);
    }
  }

  const update = (key: keyof JobForm) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <>
      <Sheet open={!emailOpen} onOpenChange={(open) => !open && onClose()}>
        <SheetContent aria-describedby="apply-flow-description">
          <SheetHeader>
            <div>
              <SheetTitle>Apply to a job</SheetTitle>
              <SheetDescription id="apply-flow-description">From a job link to a sent email, in one place.</SheetDescription>
            </div>
            <Stepper steps={STEPS} current={step} />
          </SheetHeader>

          {step === 0 && (
            <>
              <SheetBody>
                <form id="apply-link" onSubmit={(e) => { e.preventDefault(); void readLink(); }}>
                  <Field htmlFor="apply-link-input" label="Job link" error={readError ?? undefined}
                    hint="A LinkedIn post, job board or careers page. We read the job and look for the HR email.">
                    <TextField id="apply-link-input" type="url" inputMode="url" autoFocus value={link} elemBefore={<Link2 />}
                      placeholder="https://www.linkedin.com/posts/…" onChange={(e) => setLink(e.target.value)} />
                  </Field>
                </form>
                {reading && <p className="flex items-center gap-2 text-sm text-subtle"><Spinner size="sm" /> Reading the job…</p>}
              </SheetBody>
              <SheetFooter>
                <Button variant="subtle" onClick={() => { setForm({ ...EMPTY_JOB, jobUrl: link.trim() }); setStep(1); }}>
                  Enter details myself
                </Button>
                <Button type="submit" form="apply-link" variant="primary" isLoading={reading} disabled={!link.trim()}>
                  Read job <ArrowRight />
                </Button>
              </SheetFooter>
            </>
          )}

          {step === 1 && (
            <>
              <SheetBody>
                <p className="text-sm text-subtle">Check what we found. The job is saved to your applications as &quot;Preparing&quot;.</p>
                <div className="grid gap-3 @container sm:grid-cols-2">
                  <Field htmlFor="apply-title" label="Job title"><TextField id="apply-title" value={form.title} onChange={update("title")} /></Field>
                  <Field htmlFor="apply-company" label="Company"><TextField id="apply-company" value={form.company} onChange={update("company")} /></Field>
                  <Field htmlFor="apply-location" label="Location"><TextField id="apply-location" value={form.location} onChange={update("location")} /></Field>
                  <Field htmlFor="apply-hr" label="HR email" hint={form.hrEmail ? undefined : "None found: add it if you know it"}>
                    <TextField id="apply-hr" type="email" value={form.hrEmail} onChange={update("hrEmail")} />
                  </Field>
                </div>
                {formError && <SectionMessage appearance="error" title="Can't save yet">{formError}</SectionMessage>}
              </SheetBody>
              <SheetFooter>
                <Button variant="subtle" onClick={() => setStep(0)}><ArrowLeft /> Back</Button>
                <Button variant="primary" isLoading={createJob.isPending} onClick={saveJob}>Save job <ArrowRight /></Button>
              </SheetFooter>
            </>
          )}

          {step >= 2 && job && (
            <>
              <SheetBody>
                <p className="text-sm text-subtle">
                  Pick the resume to send for <span className="font-medium text-foreground">{job.title}</span> at{" "}
                  <span className="font-medium text-foreground">{job.company}</span>. Its PDF is saved to Google Drive and attached.
                </p>
                {resumes.isPending ? (
                  <p className="flex items-center gap-2 text-sm text-subtle"><Spinner size="sm" /> Loading your resumes…</p>
                ) : ownResumes.length === 0 ? (
                  <SectionMessage appearance="information" title="No resume yet">
                    <Link href={ROUTES.resumeTemplates} className="text-link hover:underline">Create one from a template</Link>, or continue and send the email without a resume.
                  </SectionMessage>
                ) : (
                  <ul className="flex flex-col gap-2" role="radiogroup" aria-label="Resume">
                    {ownResumes.map((resume) => (
                      <li key={resume.id}>
                        <button type="button" role="radio" aria-checked={resumeId === resume.id} onClick={() => setResumeId(resume.id)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-sm border px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-focus",
                            resumeId === resume.id ? "border-brand bg-selected" : "border-border hover:bg-neutral-subtle-hovered",
                          )}>
                          <FileText className="size-4 shrink-0 text-subtle" aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-foreground">{resume.title}</span>
                            <span className="block truncate text-xs text-subtle">{resume.fullName ?? "No name yet"}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {resumeId && !drive.data?.connected && !drive.isPending && (
                  <SectionMessage appearance="warning" title="Google Drive isn't connected">
                    The resume is attached from Drive. <Link href={ROUTES.connections} className="text-link hover:underline">Connect it in Settings</Link>, or continue without a resume.
                  </SectionMessage>
                )}
                <SectionMessage appearance="discovery" title="Want it tailored to this job?">
                  Ask your AI assistant to tailor your resume for this job, then pick the tailored &quot;Resume&quot; here.{" "}
                  <Link href={ROUTES.mcp} className="inline-flex items-center gap-1 text-link hover:underline"><Bot className="size-3.5" /> Set up AI assistants</Link>
                </SectionMessage>
                {resumeError && <SectionMessage appearance="error" title="Couldn't prepare the resume">{resumeError}</SectionMessage>}
              </SheetBody>
              <SheetFooter>
                <Button variant="subtle" onClick={() => { setResumeId(null); setResumeLink(null); setEmailOpen(true); }}>
                  Continue without resume
                </Button>
                <Button variant="primary" isLoading={preparing} disabled={!resumeId || !drive.data?.connected} onClick={() => void prepareResume()}>
                  <CloudUpload /> Use this resume
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      {job && (
        <ComposeEmailDialog
          job={job}
          open={emailOpen}
          resumeLink={resumeLink ?? undefined}
          // Closing the email ends the flow: the job is on the board either way
          onOpenChange={(open) => { if (!open) onClose(); }}
        />
      )}
    </>
  );
}
