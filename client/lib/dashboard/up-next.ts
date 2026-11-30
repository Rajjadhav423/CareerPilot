"use client";

import { useMemo } from "react";

import { contactEmailOf } from "@/components/applications/compose-email-dialog";
import type { FollowUp, SentEmailWithJob } from "@/lib/api/application-emails";
import type { Job } from "@/lib/api/jobs";
import type { ScheduledEmail } from "@/lib/api/scheduled-emails";
import { useFollowUps } from "@/lib/email/follow-ups";
import { useAllSentEmails } from "@/lib/email/use-application-emails";
import { useScheduledEmails } from "@/lib/email/use-scheduled-emails";
import { useJobs } from "@/lib/jobs/use-jobs";

/*
 * "Up next": what the user should do now, worked out from data the app already loads. Home lists it and the
 * sidebar shows how many need action. At most one item per job, the most urgent one.
 */

export type UpNextItem =
  /** HR replied and the job is still "Applied": read it and move the job on */
  | { kind: "reply"; id: string; job: Job; email: SentEmailWithJob }
  /** A scheduled email couldn't be sent */
  | { kind: "failed"; id: string; job: Job; scheduled: ScheduledEmail }
  /** No reply for a while, a bounce, or applied without an email (see FollowUp) */
  | { kind: "follow-up"; id: string; job: Job; followUp: FollowUp }
  /** Not applied yet and has an HR email, but nothing sent yet */
  | { kind: "ready"; id: string; job: Job }
  /** Sends by itself soon; shown for information, not counted as an action */
  | { kind: "scheduled"; id: string; job: Job; scheduled: ScheduledEmail };

const NOT_APPLIED = new Set<Job["status"]>(["SAVED", "TO_REVIEW", "PREPARING"]);

/** Most urgent first: an item of an earlier kind wins over a later one for the same job. */
const ORDER: UpNextItem["kind"][] = ["reply", "failed", "follow-up", "ready", "scheduled"];

export function useUpNext() {
  const jobs = useJobs();
  const followUps = useFollowUps();
  const sent = useAllSentEmails();
  const scheduled = useScheduledEmails();

  const items = useMemo(() => {
    const byId = new Map((jobs.data ?? []).map((job) => [job.id, job]));
    const all: UpNextItem[] = [];

    for (const email of sent.data ?? []) {
      const job = email.job ? byId.get(email.job.id) : undefined;
      if (job && email.status === "REPLIED" && job.status === "APPLIED") all.push({ kind: "reply", id: `reply:${job.id}`, job, email });
    }
    for (const item of scheduled.data ?? []) {
      const job = byId.get(item.job.id);
      if (!job) continue;
      if (item.status === "FAILED") all.push({ kind: "failed", id: `failed:${item.id}`, job, scheduled: item });
      if (item.status === "SCHEDULED") all.push({ kind: "scheduled", id: `scheduled:${item.id}`, job, scheduled: item });
    }
    for (const followUp of followUps.data ?? []) {
      const job = byId.get(followUp.job.id);
      if (job) all.push({ kind: "follow-up", id: `follow-up:${job.id}`, job, followUp });
    }
    const emailed = new Set([
      ...(sent.data ?? []).flatMap((email) => (email.job ? [email.job.id] : [])),
      ...(scheduled.data ?? []).filter((item) => item.status !== "CANCELLED").map((item) => item.job.id),
    ]);
    for (const job of jobs.data ?? []) {
      if (NOT_APPLIED.has(job.status) && !job.archived && contactEmailOf(job) && !emailed.has(job.id)) {
        all.push({ kind: "ready", id: `ready:${job.id}`, job });
      }
    }

    all.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
    const seen = new Set<string>();
    return all.filter((item) => (seen.has(item.job.id) ? false : (seen.add(item.job.id), true)));
  }, [jobs.data, followUps.data, sent.data, scheduled.data]);

  return {
    items,
    /** Items that need the user (scheduled sends happen by themselves) */
    actionCount: items.filter((item) => item.kind !== "scheduled").length,
    loading: jobs.isPending || followUps.isPending || sent.isPending || scheduled.isPending,
  };
}
