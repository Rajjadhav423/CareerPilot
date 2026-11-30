"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useUser } from "@clerk/nextjs";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  FileText,
  Link2,
  Mail,
  MailCheck,
  Search,
  Send,
} from "lucide-react";

import { ApiError } from "@/lib/api/client";
import type { Job } from "@/lib/api/jobs";
import { useUpNext, type UpNextItem } from "@/lib/dashboard/up-next";
import { useDriveStatus } from "@/lib/drive/use-drive";
import { formatSendAt } from "@/lib/email/schedule-time";
import { useGmailStatus } from "@/lib/email/use-gmail";
import { useTemplates } from "@/lib/email/use-templates";
import { JOB_STATUSES, type JobStatus } from "@/lib/jobs/statuses";
import { useJobs } from "@/lib/jobs/use-jobs";
import { useResumes } from "@/lib/resumes/use-resumes";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { ComposeEmailDialog, contactEmailOf } from "@/components/applications/compose-email-dialog";
import { AddJobDialog } from "@/components/jobs/add-job-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Lozenge } from "@/components/ui/lozenge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SectionMessage } from "@/components/ui/section-message";
import { Spinner } from "@/components/ui/spinner";
import { TextField } from "@/components/ui/text-field";

const DAY = 24 * 60 * 60 * 1000;
/** Applications a week to aim for */
const WEEKLY_GOAL = 10;
/** At most this many "Up next" items before "Show all" */
const UP_NEXT_SHOWN = 6;

/** Segment colours of the pipeline bar, from the status tokens (matching each status lozenge). */
const STATUS_BAR: Record<JobStatus, string> = {
  SAVED: "bg-neutral-bold",
  TO_REVIEW: "bg-discovery-bold",
  PREPARING: "bg-information-bold",
  APPLIED: "bg-information-bold",
  INTERVIEW: "bg-warning-bold",
  OFFER: "bg-success-bold",
  REJECTED: "bg-danger-bold",
  CLOSED: "bg-border-bold",
};

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Home: what to do now. Paste a job link, act on what's waiting, see the week's progress and finish setup. */
export function DashboardOverview() {
  const { user } = useUser();
  const jobs = useJobs();
  const upNext = useUpNext();
  // "Now" is when the jobs were fetched: no clock read during render (pure, and never during pre-rendering)
  const now = jobs.data ? jobs.dataUpdatedAt : null;
  const offline = jobs.error instanceof ApiError && jobs.error.status === 0;

  return (
    <div className="@container flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl leading-8 font-semibold text-foreground">
            {now === null ? "Welcome back" : greeting(new Date(now).getHours())}{user?.firstName ? `, ${user.firstName}` : ""}
          </h1>
          <p className="mt-1 text-sm text-subtle">
            {upNext.actionCount > 0
              ? `${upNext.actionCount} ${upNext.actionCount === 1 ? "thing needs" : "things need"} you today.`
              : "You're up to date. Find a job to apply to next."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 *:max-sm:flex-1">
          <Button asChild>
            <Link href={ROUTES.discover}><Search /> Find jobs</Link>
          </Button>
          <Button asChild>
            <Link href={ROUTES.resumes}><FileText /> Resumes</Link>
          </Button>
        </div>
      </header>

      {offline && (
        <SectionMessage appearance="error" title="Can't reach the CareerPilot server">
          Your jobs couldn&apos;t be loaded. Check your connection and refresh; if it keeps happening, the server may be
          restarting.
        </SectionMessage>
      )}
      {jobs.isError && !offline && (
        <SectionMessage appearance="error" title="Couldn't load your jobs">
          {jobs.error instanceof ApiError ? jobs.error.message : "Unexpected error."}
        </SectionMessage>
      )}

      <ApplyBox />

      <div className="grid gap-4 @4xl:grid-cols-3">
        <UpNext items={upNext.items} loading={upNext.loading} now={now} className="@4xl:col-span-2" />
        <div className="flex flex-col gap-4">
          <ThisWeek jobs={jobs.data ?? []} now={now} />
          <FinishSetup />
        </div>
      </div>

      {jobs.data && jobs.data.length > 0 && <Pipeline jobs={jobs.data} />}
    </div>
  );
}

/** The core action, one paste away: a job link opens the add-job dialog already reading it. */
function ApplyBox() {
  const [link, setLink] = useState("");
  const [opened, setOpened] = useState<string | null>(null);
  const valid = /^https?:\/\/\S+$/i.test(link.trim());

  return (
    <Card className="gap-3 p-4">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-foreground">Apply to a job</h2>
        <p className="text-sm text-subtle">Paste a LinkedIn post or job link. We fill in the job and find the HR email.</p>
      </div>
      <form
        className="flex flex-col gap-2 @md:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) setOpened(link.trim());
        }}
      >
        <TextField
          aria-label="Job link"
          type="url"
          inputMode="url"
          placeholder="https://www.linkedin.com/posts/…"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          elemBefore={<Link2 />}
          className="@md:flex-1"
        />
        <Button type="submit" variant="primary" disabled={!valid}>Add job</Button>
      </form>
      {opened && (
        <AddJobDialog
          key={opened}
          initialLink={opened}
          open
          onOpenChange={(open) => {
            if (!open) {
              setOpened(null);
              setLink("");
            }
          }}
        />
      )}
    </Card>
  );
}

function UpNext({ items, loading, now, className }: { items: UpNextItem[]; loading: boolean; now: number | null; className?: string }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? items : items.slice(0, UP_NEXT_SHOWN);

  return (
    <Card className={cn("gap-3", className)}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>Up next</CardTitle>
          <CardDescription className="mt-1">Replies, follow-ups and emails ready to send</CardDescription>
        </div>
        <Button asChild size="compact" variant="subtle">
          <Link href={ROUTES.jobsEmails}>All emails <ArrowRight /></Link>
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="flex items-center gap-2 py-2 text-sm text-subtle"><Spinner size="sm" /> Checking your applications…</p>
        ) : items.length === 0 ? (
          <p className="flex items-center gap-2 py-2 text-sm text-subtle">
            <CheckCircle2 className="size-4 text-success-text" aria-hidden />
            Nothing waiting. Paste a job link above to start your next application.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {shown.map((item) => <UpNextRow key={item.id} item={item} now={now} />)}
            {items.length > UP_NEXT_SHOWN && (
              <li className="pt-2">
                <Button size="compact" variant="link" className="px-0" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? "Show fewer" : `Show all ${items.length}`}
                </Button>
              </li>
            )}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** One thing to do, with the button that does it. */
function UpNextRow({ item, now }: { item: UpNextItem; now: number | null }) {
  const [open, setOpen] = useState(false);
  const { job } = item;
  const days = (iso: string) => (now === null ? null : Math.max(0, Math.floor((now - Date.parse(iso)) / DAY)));

  let icon = <CalendarClock className="text-warning-text" />;
  let lozenge: React.ReactNode = null;
  let detail = "";
  let action: React.ReactNode = null;

  switch (item.kind) {
    case "reply": {
      icon = <MailCheck className="text-success-text" />;
      lozenge = <Lozenge appearance="success">Replied</Lozenge>;
      const ago = item.email.repliedAt ? days(item.email.repliedAt) : null;
      detail = `${item.email.recipient} replied${ago === null ? "" : ago === 0 ? " today" : ` ${ago} ${ago === 1 ? "day" : "days"} ago`}. Read it in Gmail and update the job.`;
      action = <Button asChild size="compact"><Link href={ROUTES.jobs}>Update status</Link></Button>;
      break;
    }
    case "failed":
      icon = <AlertTriangle className="text-danger-text" />;
      lozenge = <Lozenge appearance="removed">Not sent</Lozenge>;
      detail = item.scheduled.error ?? "The scheduled email couldn't be sent.";
      action = <Button asChild size="compact"><Link href={ROUTES.jobsEmails}>Fix</Link></Button>;
      break;
    case "follow-up": {
      const { followUp } = item;
      if (followUp.kind === "BOUNCED") icon = <AlertTriangle className="text-danger-text" />;
      lozenge = followUp.kind === "DUE" ? <Lozenge appearance="moved">Follow up</Lozenge>
        : followUp.kind === "BOUNCED" ? <Lozenge appearance="removed">Bounced</Lozenge> : <Lozenge>No email</Lozenge>;
      detail = followUp.kind === "DUE"
        ? `${followUp.followUpNumber === 1 ? "Emailed" : "Followed up"} ${followUp.days} days ago, no reply`
        : followUp.kind === "BOUNCED" ? `Email to ${followUp.lastEmail.recipient} bounced` : `Applied ${followUp.days} days ago, no email sent`;
      action = (
        <>
          <Button size="compact" onClick={() => setOpen(true)}>
            <Mail /> {followUp.kind === "DUE" ? "Follow up" : followUp.kind === "BOUNCED" ? "Retry" : "Email"}
          </Button>
          <ComposeEmailDialog
            job={job}
            open={open}
            onOpenChange={setOpen}
            // A follow-up stays in the same Gmail thread; after a bounce, start fresh with an empty "To"
            followUp={followUp.kind === "DUE"
              ? { id: followUp.lastEmail.id, recipient: followUp.lastEmail.recipient, subject: followUp.lastEmail.subject, sentAt: followUp.lastEmail.sentAt }
              : undefined}
            initialTo={followUp.kind === "BOUNCED" ? "" : undefined}
          />
        </>
      );
      break;
    }
    case "ready":
      icon = <Send className="text-information-text" />;
      lozenge = <Lozenge appearance="inprogress">Ready</Lozenge>;
      detail = `Not applied yet · HR email ${contactEmailOf(job)}`;
      action = (
        <>
          <Button size="compact" variant="primary" onClick={() => setOpen(true)}><Mail /> Email HR</Button>
          <ComposeEmailDialog job={job} open={open} onOpenChange={setOpen} />
        </>
      );
      break;
    case "scheduled":
      icon = <Clock className="text-subtlest" />;
      lozenge = <Lozenge>Scheduled</Lozenge>;
      detail = `Sends ${formatSendAt(item.scheduled.sendAt)} to ${item.scheduled.recipient}`;
      action = <Button asChild size="compact" variant="subtle"><Link href={ROUTES.jobsEmails}>View</Link></Button>;
      break;
  }

  return (
    <li className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
      <span aria-hidden className="mt-0.5 shrink-0 [&_svg]:size-4">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-medium text-foreground">{job.title}</span>
          {lozenge}
        </p>
        <p className="truncate text-xs text-subtle">{job.company} · {detail}</p>
      </div>
      <div className="flex shrink-0 gap-1">{action}</div>
    </li>
  );
}

/** Applications sent in the last 7 days against the weekly goal, and replies in that time. */
function ThisWeek({ jobs, now }: { jobs: Job[]; now: number | null }) {
  const applied = now === null ? 0 : jobs.filter((job) => job.appliedAt && now - Date.parse(job.appliedAt) <= 7 * DAY).length;
  const heardBack = jobs.filter((job) => job.status === "INTERVIEW" || job.status === "OFFER").length;
  return (
    <Card className="gap-3">
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>This week</CardTitle>
          <CardDescription className="mt-1">Goal: {WEEKLY_GOAL} applications</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <p className="text-sm text-foreground">
          <span className="text-2xl font-semibold tabular-nums">{applied}</span>
          <span className="text-subtle"> / {WEEKLY_GOAL} applied</span>
        </p>
        <ProgressBar value={applied} max={WEEKLY_GOAL} label="Applications this week" />
        <p className="text-xs text-subtle">
          {heardBack > 0 ? `${heardBack} at interview or offer stage.` : applied >= WEEKLY_GOAL ? "Goal reached. Nice work!" : "Small steps every day add up."}
        </p>
      </CardContent>
    </Card>
  );
}

/** The one-time steps that make applying work; hidden once everything is done. */
function FinishSetup() {
  const resumes = useResumes();
  const gmail = useGmailStatus();
  const drive = useDriveStatus();
  const templates = useTemplates();
  const steps = useMemo(() => [
    { done: !!resumes.data?.some((resume) => !resume.aiCopy), label: "Add your resume", href: ROUTES.resumeTemplates },
    { done: !!gmail.data?.canSend, label: "Connect Gmail to send", href: ROUTES.connections },
    { done: !!drive.data?.connected, label: "Connect Google Drive", href: ROUTES.connections },
    { done: (templates.data?.length ?? 0) > 0, label: "Write an email template", href: ROUTES.templates },
  ], [resumes.data, gmail.data, drive.data, templates.data]);

  const loading = resumes.isPending || gmail.isPending || drive.isPending || templates.isPending;
  const done = steps.filter((step) => step.done).length;
  if (loading || done === steps.length) return null;

  return (
    <Card className="gap-3">
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>Finish setup</CardTitle>
          <CardDescription className="mt-1">{done} of {steps.length} done</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        <ProgressBar value={done} max={steps.length} label="Setup progress" className="mb-2" />
        <ul className="flex flex-col">
          {steps.map((step) => (
            <li key={step.label}>
              {step.done ? (
                <span className="flex items-center gap-2 py-1 text-sm text-subtle line-through">
                  <CheckCircle2 className="size-4 shrink-0 text-success-text" aria-hidden /> {step.label}
                </span>
              ) : (
                <Link href={step.href}
                  className="flex items-center gap-2 rounded-sm py-1 text-sm font-medium text-link outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus">
                  <Circle className="size-4 shrink-0 text-subtlest" aria-hidden /> {step.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function Pipeline({ jobs }: { jobs: Job[] }) {
  const items = JOB_STATUSES.map((status) => ({ ...status, count: jobs.filter((job) => job.status === status.id).length }));
  const total = jobs.length;
  return (
    <Card className="gap-4">
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>Pipeline</CardTitle>
          <CardDescription className="mt-1">{total} {total === 1 ? "application" : "applications"}</CardDescription>
        </div>
        <Button asChild size="compact" variant="subtle">
          <Link href={ROUTES.jobs}>Open board <ArrowRight /></Link>
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {/* One bar split by status */}
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-neutral" role="img"
          aria-label={items.filter((i) => i.count > 0).map((i) => `${i.label}: ${i.count}`).join(", ")}>
          {items.filter((item) => item.count > 0).map((item) => (
            <span key={item.id} className={cn("h-full", STATUS_BAR[item.id])} style={{ width: `${(item.count / total) * 100}%` }} />
          ))}
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-2 @lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2 rounded-sm px-1 py-0.5">
              <span className="flex min-w-0 items-center gap-2">
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", STATUS_BAR[item.id])} />
                <span className={cn("truncate text-sm", item.count === 0 ? "text-subtlest" : "text-foreground")}>{item.label}</span>
              </span>
              <span className={cn("text-sm font-semibold tabular-nums", item.count === 0 ? "text-subtlest" : "text-foreground")}>
                {item.count}
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
