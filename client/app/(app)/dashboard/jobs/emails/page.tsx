import type { Metadata } from "next";

import { ApplicationsHeader } from "@/components/jobs/applications-header";
import { ScheduledEmailList } from "@/components/jobs/scheduled-email-list";
import { SentEmailList } from "@/components/jobs/sent-email-list";
import { ReplyTrackingNotice } from "@/components/jobs/job-email-status";

export const metadata: Metadata = {
  title: "Applications · Emails",
};

export default function JobEmailsPage() {
  return (
    <>
      <ApplicationsHeader active="emails" />

      <ReplyTrackingNotice className="mb-4" />
      <ScheduledEmailList className="mb-6" />
      <SentEmailList />
    </>
  );
}
