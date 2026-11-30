"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";

import type { Job } from "@/lib/api/jobs";
import { safeUrl } from "@/lib/safe-url";
import { cn } from "@/lib/utils";
import { JobDrawer } from "./job-drawer";

/** A job's title: clicking it opens the job's details panel; the icon next to it opens the posting. */
export function JobTitle({ job, className }: { job: Job; className?: string }) {
  const [open, setOpen] = useState(false);
  const posting = safeUrl(job.jobUrl);
  return (
    <span className={cn("inline", className)}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-xs text-left font-medium break-words text-foreground outline-none hover:text-link hover:underline focus-visible:ring-2 focus-visible:ring-focus"
      >
        {job.title}
      </button>
      {posting && (
        <a
          href={posting}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open the ${job.title} posting`}
          className="ml-1 inline-flex align-middle text-subtlest outline-none hover:text-link focus-visible:ring-2 focus-visible:ring-focus"
        >
          <ExternalLink className="size-3.5" />
        </a>
      )}
      <JobDrawer job={job} open={open} onOpenChange={setOpen} />
    </span>
  );
}
