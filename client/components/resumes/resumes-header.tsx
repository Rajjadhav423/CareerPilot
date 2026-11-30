import { FileText, FolderOpen, LayoutTemplate } from "lucide-react";

import { ROUTES } from "@/lib/routes";
import { PageHeader } from "@/components/ui/page-header";
import { TabNav } from "@/components/ui/tabs";

const TABS = [
  { id: "resumes", label: "My resumes", href: ROUTES.resumes, icon: FileText },
  { id: "templates", label: "Templates", href: ROUTES.resumeTemplates, icon: LayoutTemplate },
  { id: "files", label: "Files", href: ROUTES.documents, icon: FolderOpen },
] as const;

/** Resumes: title and My resumes / Templates / Files (PDFs in Drive) tabs. */
export function ResumesHeader({ active, description, actions }: {
  active: (typeof TABS)[number]["id"];
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5">
      <PageHeader
        className="mb-2"
        title="Resumes"
        description={description}
        actions={actions}
        breadcrumbs={[{ label: "CareerPilot", href: ROUTES.dashboard }, { label: "Resumes" }]}
      />
      <TabNav items={TABS} active={active} />
    </div>
  );
}
