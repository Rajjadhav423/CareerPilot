import type { Metadata } from "next";

import { ResumeList } from "@/components/resumes/resume-list";
import { ResumesHeader } from "@/components/resumes/resumes-header";

export const metadata: Metadata = {
  title: "Resumes",
};

export default function ResumesPage() {
  return (
    <>
      <ResumesHeader active="resumes" description="Write your resume once, pick a template, and create ATS-friendly PDFs." />
      <div className="@container">
        <ResumeList />
      </div>
    </>
  );
}
