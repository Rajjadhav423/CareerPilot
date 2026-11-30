import type { Metadata } from "next";

import { ResumesHeader } from "@/components/resumes/resumes-header";
import { TemplateGallery } from "@/components/resumes/template-gallery";

export const metadata: Metadata = {
  title: "Resume templates",
};

export default function ResumeTemplatesPage() {
  return (
    <>
      <ResumesHeader active="templates"
        description="Pick a template: it opens filled in with your saved details, ready to edit in the form or as JSON." />
      <div className="@container">
        <TemplateGallery />
      </div>
    </>
  );
}
