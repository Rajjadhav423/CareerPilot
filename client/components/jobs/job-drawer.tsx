"use client";

import { useState } from "react";
import { ExternalLink, Mail, Pencil } from "lucide-react";

import type { EmailTrackingStatus } from "@/lib/api/application-emails";
import type { Job } from "@/lib/api/jobs";
import { formatRelativeTime } from "@/lib/format";
import { useSentEmails } from "@/lib/email/use-application-emails";
import { safeUrl } from "@/lib/safe-url";
import { ComposeEmailDialog, contactEmailOf } from "@/components/applications/compose-email-dialog";
import { Button } from "@/components/ui/button";
import { Lozenge } from "@/components/ui/lozenge";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { AddJobDialog } from "./add-job-dialog";
import { workModeLabel } from "./job-card";
import { JobStatusSelect } from "./job-status-select";

const EMAIL_STATUS: Record<EmailTrackingStatus, { label: string; appearance: React.ComponentProps<typeof Lozenge>["appearance"] }> = {
  SENT: { label: "Sent", appearance: "default" },
  DELIVERED: { label: "Delivered", appearance: "inprogress" },
  OPENED: { label: "Opened", appearance: "new" },
  REPLIED: { label: "Replied", appearance: "success" },
  BOUNCED: { label: "Bounced", appearance: "removed" },
};

/** One job's details, status, emails and actions in a side panel, so the board or list stays in view. */
export function JobDrawer({ job, open, onOpenChange }: { job: Job; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [composeOpen, setComposeOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const emails = useSentEmails(job.id, open);
  const hrEmail = contactEmailOf(job);
  const posting = safeUrl(job.jobUrl);
  // The notes without the "HR email: …" line, which is shown on its own
  const notes = (job.notes ?? "").split("\n").filter((line) => !/^HR email:/i.test(line.trim())).join("\n").trim();

  return (
    <>
      <Sheet open={open && !composeOpen && !editOpen} onOpenChange={onOpenChange}>
        <SheetContent aria-describedby={`job-drawer-${job.id}`}>
          <SheetHeader>
            <div className="min-w-0">
              <SheetTitle className="break-words">{job.title}</SheetTitle>
              <SheetDescription id={`job-drawer-${job.id}`}>{job.company}{job.location ? ` · ${job.location}` : ""}</SheetDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <JobStatusSelect job={job} />
              {job.workMode && <Lozenge appearance={job.workMode === "REMOTE" ? "new" : "default"}>{workModeLabel[job.workMode]}</Lozenge>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" size="compact" onClick={() => setComposeOpen(true)}>
                <Mail /> {job.appliedAt ? "Email again" : "Email HR"}
              </Button>
              <Button size="compact" onClick={() => setEditOpen(true)}><Pencil /> Edit</Button>
              {posting && (
                <Button asChild size="compact" variant="subtle">
                  <a href={posting} target="_blank" rel="noopener noreferrer"><ExternalLink /> Job posting</a>
                </Button>
              )}
            </div>
          </SheetHeader>

          <SheetBody>
            <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="font-semibold text-subtle">HR email</dt>
              <dd className="min-w-0 break-all">{hrEmail || <span className="text-subtlest">None yet</span>}</dd>
              <dt className="font-semibold text-subtle">Added</dt>
              <dd>{formatRelativeTime(job.createdAt)}</dd>
              <dt className="font-semibold text-subtle">Applied</dt>
              <dd>{job.appliedAt ? formatRelativeTime(job.appliedAt) : <span className="text-subtlest">Not yet</span>}</dd>
            </dl>

            <section aria-labelledby={`emails-${job.id}`} className="flex flex-col gap-2">
              <h3 id={`emails-${job.id}`} className="text-sm font-semibold text-foreground">Emails</h3>
              {emails.isPending ? (
                <p className="flex items-center gap-2 text-sm text-subtle"><Spinner size="sm" /> Loading…</p>
              ) : (emails.data ?? []).length === 0 ? (
                <p className="text-sm text-subtle">No emails sent for this job yet.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-border rounded-sm border border-border">
                  {emails.data!.map((email) => (
                    <li key={email.id} className="flex items-start justify-between gap-3 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{email.subject}</p>
                        <p className="truncate text-xs text-subtle">To {email.recipient} · {formatRelativeTime(email.sentAt)}</p>
                      </div>
                      <Lozenge appearance={EMAIL_STATUS[email.status].appearance}>{EMAIL_STATUS[email.status].label}</Lozenge>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {job.description && (
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-foreground">Description</h3>
                <p className="text-sm whitespace-pre-wrap text-subtle">{job.description}</p>
              </section>
            )}

            {notes && (
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-foreground">Notes</h3>
                <p className="text-sm whitespace-pre-wrap text-subtle">{notes}</p>
              </section>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      <ComposeEmailDialog job={job} open={composeOpen} onOpenChange={setComposeOpen} />
      <AddJobDialog job={job} open={editOpen} onOpenChange={setEditOpen} />
    </>
  );
}
