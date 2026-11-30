import type { Metadata } from "next";

import { ApplicationsHeader } from "@/components/jobs/applications-header";
import { JobBoard } from "@/components/jobs/job-board";
import { ReplyTrackingNotice } from "@/components/jobs/job-email-status";

export const metadata: Metadata = {
  title: "Applications",
};

export default function JobBoardPage() {
  return (
    <>
      <ApplicationsHeader active="board" />

      <ReplyTrackingNotice className="mb-4" />
      <JobBoard />
    </>
  );
}
