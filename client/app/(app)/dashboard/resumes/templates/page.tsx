import type { Metadata } from "next";

import { ROUTES } from "@/lib/routes";
import { TemplateGallery } from "@/components/resumes/template-gallery";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Resume templates",
};

export default function ResumeTemplatesPage() {
  return (
    <>
      <PageHeader
        title="Resume templates"
        description="Pick a template: it opens filled in with your saved details, ready to edit in the form or as JSON."
        breadcrumbs={[
          { label: "CareerPilot", href: ROUTES.dashboard },
          { label: "Resumes", href: ROUTES.resumes },
          { label: "Templates" },
        ]}
      />
      <div className="@container">
        <TemplateGallery />
      </div>
    </>
  );
}
