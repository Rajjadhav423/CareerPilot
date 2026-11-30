import type { Metadata } from "next";

import { ApplicationsHeader } from "@/components/jobs/applications-header";
import { JobList } from "@/components/jobs/job-list";
import { ReplyTrackingNotice } from "@/components/jobs/job-email-status";

export const metadata: Metadata = {
  title: "Applications · List",
};

export default function JobListPage() {
  return (
    <>
      <ApplicationsHeader active="list" />

      <ReplyTrackingNotice className="mb-4" />
      <JobList />
    </>
  );
}
