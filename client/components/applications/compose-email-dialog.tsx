"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarClock, Paperclip, Send } from "lucide-react";

import type { ComposedEmail, SendEmailResult } from "@/lib/api/application-emails";
import { ApiError } from "@/lib/api/client";
import type { Job } from "@/lib/api/jobs";
import { findPlaceholders, insertAtCursor, isValidEmailAddress } from "@/lib/email/placeholders";
import { useComposeEmail, useSendEmail, useSentEmails } from "@/lib/email/use-application-emails";
import { formatSendAt, isFarEnoughAhead, timeZoneName, toSendAt, tomorrow } from "@/lib/email/schedule-time";
import { GMAIL_STATUS_KEY, useAllowScheduling, useConnectGmail, useGmailStatus } from "@/lib/email/use-gmail";
import { useScheduleEmail } from "@/lib/email/use-scheduled-emails";
import type { ScheduledEmail } from "@/lib/api/scheduled-emails";
import { useTemplates } from "@/lib/email/use-templates";
import { formatRelativeTime } from "@/lib/format";
import { JOB_STATUSES } from "@/lib/jobs/statuses";
import { useDriveDocuments, useDriveStatus } from "@/lib/drive/use-drive";
import { ROUTES } from "@/lib/routes";
import { AddDetailDialog } from "@/components/settings/add-detail-dialog";
import { FieldsMenu } from "@/components/settings/fields-menu";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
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
import { Spinner } from "@/components/ui/spinner";
import { TextField } from "@/components/ui/text-field";
import { Toggle } from "@/components/ui/toggle";
import { Textarea } from "@/components/ui/textarea";
import { TimePicker } from "@/components/ui/time-picker";

import { EmailStatusLozenge } from "./email-status";

type ComposeEmailDialogProps = {
  job: Job;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Recipient to start with, e.g. the HR email found when the job was added. Defaults to one in the job's notes. */
  initialTo?: string;
  /** Write a follow-up to this earlier email instead of a new application: same thread, "Re:" subject */
  followUp?: FollowUpOf;
  /** A resume PDF's Google Drive link to put in the email (and attach), e.g. the one the apply flow just saved */
  resumeLink?: string;
};

/** The earlier email a follow-up answers. */
export type FollowUpOf = { id: string; recipient: string; subject: string; sentAt: string };

/** "Re: <subject>", without stacking "Re: Re:". */
export const replySubject = (subject: string) => (/^re:/i.test(subject.trim()) ? subject.trim() : `Re: ${subject.trim()}`);

function followUpBody(job: Job, followUp: FollowUpOf, name: string | null | undefined) {
  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" }).format(new Date(followUp.sentAt));
  return [
    "Hi,",
    "",
    `I'm following up on my application for the ${job.title} role at ${job.company}, which I sent on ${date}. `
      + "I'm still very interested in the position and would be glad to share anything else you need.",
    "",
    "Thank you for your time.",
    "",
    "Best regards,",
    ...(name ? [name] : []),
  ].join("\n");
}

/** "HR email: hr@acme.com" saved in the job's notes when it was added from a post. */
export function contactEmailOf(job: Job): string {
  const match = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/.exec(job.notes ?? "");
  return match?.[0] ?? "";
}

/**
 * Write an application email for one job: pick a template, edit the filled-in draft, review, then send from
 * the user's Gmail. Edits only change this email, never the saved template.
 */
export function ComposeEmailDialog({ job, open, onOpenChange, initialTo, followUp, resumeLink }: ComposeEmailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        {open && (
          <Composer
            job={job}
            initialTo={followUp?.recipient ?? initialTo ?? contactEmailOf(job)}
            followUp={followUp}
            resumeLink={resumeLink}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

type Draft = { to: string; subject: string; body: string };
type Step = "compose" | "review" | "sent" | "scheduled";

function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "Unexpected error.";
}

function Composer({ job, initialTo, followUp, resumeLink, onClose }: {
  job: Job; initialTo: string; followUp?: FollowUpOf; resumeLink?: string; onClose: () => void;
}) {
  const { user } = useUser();
  const queryClient = useQueryClient();
  const templates = useTemplates();
  const gmail = useGmailStatus();
  const connectGmail = useConnectGmail();
  const sent = useSentEmails(job.id);
  const compose = useComposeEmail(job.id);
  const send = useSendEmail(job.id);
  const schedule = useScheduleEmail(job.id);
  const allowScheduling = useAllowScheduling();

  const [step, setStep] = useState<Step>("compose");
  // Send now, or schedule: the email waits as a draft in the user's Gmail until the chosen time
  const [when, setWhen] = useState<"now" | "later">("now");
  const [sendDate, setSendDate] = useState(() => tomorrow());
  const [sendTime, setSendTime] = useState("09:00");
  const [scheduled, setScheduled] = useState<ScheduledEmail | null>(null);
  const [timeError, setTimeError] = useState<string | null>(null);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [composed, setComposed] = useState<ComposedEmail | null>(null);
  const [draft, setDraft] = useState<Draft>(() => followUp
    ? { to: initialTo, subject: replySubject(followUp.subject), body: followUpBody(job, followUp, user?.fullName) }
    : { to: initialTo, subject: "", body: "" });
  const [toTouched, setToTouched] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [result, setResult] = useState<SendEmailResult | null>(null);
  // Attach the resume chosen under "Resume link" (the same Drive PDF) to the email
  // A follow-up doesn't resend the resume unless the user turns it on
  const [attach, setAttach] = useState(!followUp);

  const { mutate: runCompose } = compose;

  function loadTemplate(id: string | null) {
    runCompose(id, {
      onSuccess: (email) => {
        setComposed(email);
        setTemplateId(email.templateId);
        // The recipient is kept: it doesn't come from the template
        setDraft((current) => ({ ...current, subject: email.subject, body: resumeLink ? withResumeLink(email.body, resumeLink) : email.body }));
      },
    });
  }

  // First draft from the default template (the server picks it when no id is given). Once per opening,
  // also under React Strict Mode's double effects in development.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // A follow-up starts from its own short draft; the user can still pick a template
    if (!followUp) loadTemplate(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the dialog opens
  }, []);

  /** A missing field being saved as a detail (Settings), e.g. "resume_url" */
  const [detailKey, setDetailKey] = useState<string | null>(null);
  /** "Add a detail" from the Insert detail menu: its value goes in at the cursor */
  const [addingDetail, setAddingDetail] = useState(false);
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  /** The box last typed in: details are inserted there */
  const [target, setTarget] = useState<"subject" | "body">("body");

  // Resume PDFs saved to Google Drive: picking one puts its link in the email
  const drive = useDriveStatus();
  const driveDocs = useDriveDocuments(!!drive.data?.connected);
  const drivePdfs = (driveDocs.data ?? []).filter((d) => d.webViewLink && d.mimeType === "application/pdf");
  /** The Drive PDF whose link is in the email: the one chosen under "Resume link" */
  const linked = drivePdfs.find((d) => d.webViewLink && draft.body.includes(d.webViewLink)) ?? null;
  const attached = attach ? linked : null;

  /** Swaps the Drive file link already in the email for the chosen one, or inserts it at the cursor. */
  function applyResumeLink(link: string) {
    const existing = draft.body.match(DRIVE_FILE_LINK)?.[0];
    if (existing) setDraft((current) => ({ ...current, body: current.body.replace(existing, link) }));
    else insertDetail(link);
  }

  /** Puts a saved detail's value where the cursor was (an email is sent as final text, so no {{placeholder}}). */
  function insertDetail(value: string) {
    const element = target === "subject" ? subjectRef.current : bodyRef.current;
    const selection = element ? { start: element.selectionStart ?? 0, end: element.selectionEnd ?? 0 } : null;
    const result = insertAtCursor(draft[target], value, selection);
    setDraft((current) => ({ ...current, [target]: result.value }));
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(result.cursor, result.cursor);
    });
  }

  const recipient = draft.to.trim();
  const recipientValid = isValidEmailAddress(recipient);
  const remaining = findPlaceholders(`${draft.subject}\n${draft.body}`);
  const missingStill = (composed?.missingFields ?? []).filter((field) => remaining.includes(field.placeholder));
  const otherStill = remaining.filter((p) => !missingStill.some((field) => field.placeholder === p));
  const canSend = !!gmail.data?.canSend;
  const ready = recipientValid && remaining.length === 0 && !!draft.subject.trim() && !!draft.body.trim();

  function update<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function confirmAndSend() {
    send.mutate(
      { to: recipient, subject: draft.subject.trim(), body: draft.body, templateId, driveDocumentId: attached?.id ?? null, replyToId: followUp?.id ?? null, confirmed: true },
      {
        onSuccess: (sentResult) => {
          setResult(sentResult);
          setStep("sent");
        },
        onError: (error) => {
          // Connection problems: refresh the status so the dialog shows the right fix
          if (error instanceof ApiError && error.code?.startsWith("GMAIL_")) {
            queryClient.invalidateQueries({ queryKey: GMAIL_STATUS_KEY });
          }
        },
      },
    );
  }

  const sendAt = when === "later" ? toSendAt(sendDate, sendTime) : null;
  const canSchedule = !!gmail.data?.canSchedule;
  const busy = send.isPending || schedule.isPending;

  function confirmAndSchedule() {
    if (!isFarEnoughAhead(sendAt)) {
      setTimeError("Pick a time at least a minute from now.");
      return;
    }
    setTimeError(null);
    schedule.mutate(
      { to: recipient, subject: draft.subject.trim(), body: draft.body, templateId, driveDocumentId: attached?.id ?? null, replyToId: followUp?.id ?? null, confirmed: true, sendAt },
      {
        onSuccess: (scheduledEmail) => {
          setScheduled(scheduledEmail);
          setStep("scheduled");
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code?.startsWith("GMAIL_")) {
            queryClient.invalidateQueries({ queryKey: GMAIL_STATUS_KEY });
          }
        },
      },
    );
  }

  if (step === "scheduled" && scheduled) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{followUp ? "Follow-up scheduled" : "Email scheduled"}</DialogTitle>
          <DialogDescription>
            {job.title} at {job.company}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4 py-4">
          <SectionMessage appearance="success" title={`Scheduled for ${formatSendAt(scheduled.sendAt)}`}>
            It&apos;s waiting as a draft in your Gmail Drafts and will be sent to {scheduled.recipient} at that time. Edits
            you make to the draft in Gmail are what gets sent. Change or cancel it under Jobs &rarr; Emails.
          </SectionMessage>
        </DialogBody>
        <DialogFooter>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </>
    );
  }

  if (step === "sent" && result) {
    const statusLabel = JOB_STATUSES.find((s) => s.id === result.jobStatus)?.label ?? result.jobStatus;
    return (
      <>
        <DialogHeader>
          <DialogTitle>{followUp ? "Follow-up sent" : "Email sent"}</DialogTitle>
          <DialogDescription>
            {job.title} at {job.company}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4 py-4">
          <SectionMessage appearance="success" title={`Gmail accepted your email to ${recipient}`}>
            It&apos;s in your Gmail Sent folder. This job is now in <strong>{statusLabel}</strong>.
          </SectionMessage>
        </DialogBody>
        <DialogFooter>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </DialogFooter>
      </>
    );
  }

  if (step === "review") {
    return (
      <>
        <DialogHeader>
          <DialogTitle>{when === "later" ? "Review and schedule" : "Review and send"}</DialogTitle>
          <DialogDescription>
            This is exactly what will be sent. Nothing goes out until you press {when === "later" ? "Schedule" : "Send"}.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4 py-4">
          {send.error && (
            <SectionMessage appearance="error" title="The email wasn't sent">
              {errorMessage(send.error)}
            </SectionMessage>
          )}
          {schedule.error && (
            <SectionMessage appearance="error" title="The email wasn't scheduled">
              {errorMessage(schedule.error)}
            </SectionMessage>
          )}

          {/* When: send now, or schedule (it waits as a draft in the user's Gmail) */}
          <div className="flex flex-col gap-3">
            <div role="radiogroup" aria-label="When to send" className="flex gap-1.5">
              <Button size="compact" role="radio" aria-checked={when === "now"} isSelected={when === "now"}
                onClick={() => setWhen("now")} disabled={busy}>
                <Send /> Send now
              </Button>
              <Button size="compact" role="radio" aria-checked={when === "later"} isSelected={when === "later"}
                onClick={() => setWhen("later")} disabled={busy}>
                <CalendarClock /> Schedule
              </Button>
            </div>
            {when === "later" && (
              <>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Field htmlFor="send-date" label="Date" error={timeError ?? undefined}>
                    <DatePicker id="send-date" value={sendDate}
                      onChange={(next) => { setSendDate(next); setTimeError(null); }} disabled={busy} />
                  </Field>
                  <Field htmlFor="send-time" label="Time" hint={timeZoneName()}>
                    <TimePicker id="send-time" value={sendTime} disabled={busy}
                      onChange={(next) => { setSendTime(next); setTimeError(null); }} />
                  </Field>
                </div>
                {!gmail.isPending && !canSchedule ? (
                  <SectionMessage appearance="information" title="Allow scheduling in Gmail"
                    actions={<Button size="compact" variant="primary" isLoading={allowScheduling.isPending}
                      onClick={() => allowScheduling.mutate()}>Allow scheduling</Button>}>
                    Scheduled emails wait as drafts in your Gmail until they&apos;re sent, so Google asks you once to let
                    CareerPilot create drafts. You&apos;ll come back here afterwards.
                  </SectionMessage>
                ) : (
                  <p className="text-xs text-subtle">
                    Gmail&apos;s API can&apos;t use Gmail&apos;s own Scheduled folder, so this waits in your Gmail
                    <strong> Drafts</strong> and CareerPilot sends it at the chosen time (within a few minutes).
                  </p>
                )}
              </>
            )}
          </div>

          <dl className="rounded-sm border border-border text-sm">
            <div className="flex flex-col gap-0.5 border-b border-border px-3 py-2 sm:flex-row sm:gap-2">
              <dt className="w-16 shrink-0 font-semibold text-subtle">From</dt>
              <dd className="break-all">{gmail.data?.googleEmail ?? "Your Gmail account"}</dd>
            </div>
            <div className="flex flex-col gap-0.5 border-b border-border px-3 py-2 sm:flex-row sm:gap-2">
              <dt className="w-16 shrink-0 font-semibold text-subtle">To</dt>
              <dd className="break-all">{recipient}</dd>
            </div>
            <div className="flex flex-col gap-0.5 border-b border-border px-3 py-2 sm:flex-row sm:gap-2">
              <dt className="w-16 shrink-0 font-semibold text-subtle">Subject</dt>
              <dd className="break-words">{draft.subject.trim()}</dd>
            </div>
            {attached && (
              <div className="flex flex-col gap-0.5 border-b border-border px-3 py-2 sm:flex-row sm:gap-2">
                <dt className="w-16 shrink-0 font-semibold text-subtle">Attached</dt>
                <dd className="flex min-w-0 items-center gap-1.5 break-words"><Paperclip className="size-4 shrink-0" /> {attached.name}</dd>
              </div>
            )}
            {/* Plain text rendered by React (escaped); the server escapes it again for the HTML version */}
            <dd className="max-h-72 overflow-y-auto px-3 py-3 break-words whitespace-pre-wrap">{draft.body}</dd>
          </dl>

          <Checkbox
            id="email-reviewed"
            checked={reviewed}
            onCheckedChange={(checked) => setReviewed(checked === true)}
            disabled={busy}
            label={when === "later"
              ? `I've checked this email and want it sent to ${recipient} at the chosen time`
              : `I've checked this email and want to send it to ${recipient}`}
            description={when === "later"
              ? "You can change the time or cancel it until it's sent. When it's sent, this job moves to Applied."
              : followUp
                ? "Once Gmail accepts it, the email can't be recalled. It goes in the same Gmail thread as your earlier email."
                : "Once Gmail accepts it, the email can't be recalled and this job moves to Applied."}
          />
        </DialogBody>
        <DialogFooter>
          <Button variant="subtle" onClick={() => setStep("compose")} disabled={busy}>
            <ArrowLeft /> Back to editing
          </Button>
          {when === "later" ? (
            <Button variant="primary" disabled={!reviewed || !ready || !canSchedule} isLoading={schedule.isPending} onClick={confirmAndSchedule}>
              <CalendarClock /> Schedule
            </Button>
          ) : (
            <Button variant="primary" disabled={!reviewed || !ready || !canSend} isLoading={send.isPending} onClick={confirmAndSend}>
              <Send /> Send now
            </Button>
          )}
        </DialogFooter>
      </>
    );
  }

  return (
    <form
      noValidate
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        setToTouched(true);
        if (ready && canSend) {
          setReviewed(false);
          send.reset();
          setStep("review");
        }
      }}
    >
      <DialogHeader>
        <DialogTitle>{followUp ? "Write a follow-up" : "Write application email"}</DialogTitle>
        <DialogDescription>
          {job.title} at {job.company}
        </DialogDescription>
      </DialogHeader>

      <DialogBody className="flex flex-col gap-4 py-4">
        <GmailNotice gmail={gmail} connect={connectGmail} />

        {sent.data && sent.data.length > 0 && (
          <SectionMessage appearance="information" title="You've already emailed about this job">
            <ul className="flex flex-col gap-0.5">
              {sent.data.slice(0, 3).map((email) => (
                <li key={email.id} className="flex flex-wrap items-center gap-2 break-words">
                  <span>To {email.recipient}, {formatRelativeTime(email.sentAt)}</span>
                  <EmailStatusLozenge email={email} />
                </li>
              ))}
            </ul>
          </SectionMessage>
        )}

        <Field
          htmlFor="email-template"
          label="Template"
          hint={
            templates.data?.length === 0 ? (
              <>
                No templates yet.{" "}
                <Link href={ROUTES.templates} className="text-link hover:underline">
                  Create one
                </Link>{" "}
                or write the email below.
              </>
            ) : (
              "Switching templates replaces the subject and body below."
            )
          }
        >
          <Select
            id="email-template"
            value={templateId ?? ""}
            disabled={!templates.data || compose.isPending}
            onChange={(e) => loadTemplate(e.target.value || null)}
          >
            {!templateId && <option value="">No template</option>}
            {templates.data?.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
                {template.isDefault ? " (default)" : ""}
              </option>
            ))}
          </Select>
        </Field>

        {compose.error && (
          <SectionMessage appearance="error" title="Couldn't fill in the template">
            {errorMessage(compose.error)}
          </SectionMessage>
        )}

        {compose.isPending && !composed ? (
          <div className="flex items-center gap-2 py-6 text-subtle">
            <Spinner /> Filling in the template…
          </div>
        ) : (
          <>
            {remaining.length > 0 && (
              <SectionMessage appearance="warning" title="Fill in the blanks before sending">
                <AddDetailDialog open={detailKey !== null} onOpenChange={(open) => !open && setDetailKey(null)}
                  initialKey={detailKey ?? undefined}
                  onAdded={(field) => {
                    // Fill it into this email straight away; later emails get it from the saved detail
                    const fill = (text: string) => text.split(`{{${field.key}}}`).join(field.value);
                    setDraft((current) => ({ ...current, subject: fill(current.subject), body: fill(current.body) }));
                  }} />
                <ul className="flex list-disc flex-col gap-0.5 pl-4">
                  {missingStill.map((field) => (
                    <li key={field.key}>
                      No {field.label.toLowerCase()} yet: <Button type="button" size="compact" variant="link" className="h-auto px-0"
                        onClick={() => setDetailKey(field.key)}>add it once</Button>{" "}
                      (saved for every email), or replace <code className="font-mono">{field.placeholder}</code> with your own text.
                    </li>
                  ))}
                  {otherStill.map((placeholder) => (
                    <li key={placeholder}>
                      <code className="font-mono">{placeholder}</code> isn&apos;t a field CareerPilot can fill: edit or remove it.
                    </li>
                  ))}
                </ul>
              </SectionMessage>
            )}

            <Field
              htmlFor="email-to"
              label="To"
              required
              error={toTouched && !recipientValid ? "Enter one email address, like hr@company.com" : undefined}
              hint="The recruiter or hiring manager. One address."
            >
              <TextField
                id="email-to"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="hr@company.com"
                value={draft.to}
                onChange={(e) => update("to", e.target.value)}
                onBlur={() => setToTouched(true)}
                aria-invalid={toTouched && !recipientValid}
                aria-describedby={toTouched && !recipientValid ? "email-to-error" : undefined}
                maxLength={254}
              />
            </Field>

            <div className="-mb-2 flex items-center justify-end gap-2">
              <span className="text-xs text-subtlest">GitHub, LinkedIn, portfolio…</span>
              <FieldsMenu hint={`Insert into the ${target}`} keepFocus
                onPick={(_placeholder, field) => insertDetail(field.value)}
                onAddDetail={() => setAddingDetail(true)} />
              <AddDetailDialog open={addingDetail} onOpenChange={setAddingDetail}
                onAdded={(field) => insertDetail(field.value)} />
            </div>

            <Field htmlFor="email-subject" label="Subject" required>
              <TextField
                id="email-subject"
                ref={subjectRef}
                onFocus={() => setTarget("subject")}
                value={draft.subject}
                onChange={(e) => update("subject", e.target.value.replace(/[\r\n]+/g, " "))}
                maxLength={255}
              />
            </Field>

            <Field htmlFor="email-body" label="Email" required hint="Changes here apply to this email only, not the template.">
              <Textarea
                id="email-body"
                ref={bodyRef}
                onFocus={() => setTarget("body")}
                rows={12}
                className="min-h-56"
                value={draft.body}
                onChange={(e) => update("body", e.target.value)}
                maxLength={20000}
              />
            </Field>

            <Field htmlFor="email-resume-link" label="Resume"
              hint={drivePdfs.length > 0
                ? "Its Google Drive link replaces the one in the email (or is added at the cursor). Anyone with the link can view it."
                : drive.data?.connected
                  ? "No resumes in Google Drive yet. Use Save to Drive in the resume editor."
                  : "Connect Google Drive and save resumes there to pick them here."}>
              <Select id="email-resume-link" value={linked?.id ?? ""} disabled={drivePdfs.length === 0}
                onChange={(e) => {
                  const doc = drivePdfs.find((d) => d.id === e.target.value);
                  if (doc?.webViewLink) applyResumeLink(doc.webViewLink);
                }}>
                <option value="">{driveDocs.isPending && drive.data?.connected ? "Loading…" : "Choose a resume…"}</option>
                {drivePdfs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>

            <Toggle id="email-attach" checked={attach} onCheckedChange={setAttach} disabled={!linked}
              label={linked ? <>Also attach <span className="font-semibold">{linked.name}</span> to the email</> : "Attach the resume (choose one above)"} />
          </>
        )}
      </DialogBody>

      <DialogFooter>
        <DialogClose asChild>
          <Button variant="subtle">Cancel</Button>
        </DialogClose>
        <Button type="submit" variant="primary" disabled={!ready || !canSend || compose.isPending}>
          Review email
        </Button>
      </DialogFooter>
    </form>
  );
}

function GmailNotice({
  gmail,
  connect,
}: {
  gmail: ReturnType<typeof useGmailStatus>;
  connect: ReturnType<typeof useConnectGmail>;
}) {
  if (gmail.isPending || gmail.data?.canSend) return null;
  if (gmail.error) {
    return (
      <SectionMessage appearance="error" title="Couldn't check your Gmail connection">
        {errorMessage(gmail.error)}
      </SectionMessage>
    );
  }
  if (!gmail.data.configured) {
    return (
      <SectionMessage appearance="warning" title="Sending isn't available">
        Email sending isn&apos;t set up on this server yet. You can still write the email and copy it.
      </SectionMessage>
    );
  }
  return (
    <SectionMessage
      appearance="warning"
      title={gmail.data.connected ? "Allow CareerPilot to send from your Gmail" : "Connect Gmail to send"}
      actions={
        <Button size="compact" variant="primary" isLoading={connect.isPending} onClick={() => connect.mutate()}>
          {gmail.data.connected ? "Allow sending" : "Connect Gmail"}
        </Button>
      }
    >
      You&apos;ll be taken to Google and brought back here. Your draft isn&apos;t kept, so copy anything you&apos;ve written first.
      {connect.error && <p className="mt-1 text-danger-text">{connect.error.message}</p>}
    </SectionMessage>
  );
}

/** A Google Drive file link, e.g. https://drive.google.com/file/d/<id>/view?usp=sharing */
const DRIVE_FILE_LINK = /https:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]+[^\s]*/;

/** The body with this resume link in place of the template's Drive link, or added at the end when it has none. */
function withResumeLink(body: string, link: string) {
  const existing = body.match(DRIVE_FILE_LINK)?.[0];
  return existing ? body.replace(existing, link) : `${body.trimEnd()}\n\nResume: ${link}`;
}
