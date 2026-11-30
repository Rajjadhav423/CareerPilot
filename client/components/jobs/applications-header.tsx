import { Columns3, List, Mail } from "lucide-react";

import { ROUTES } from "@/lib/routes";
import { PageHeader } from "@/components/ui/page-header";
import { StickyHeader } from "@/components/ui/sticky-header";
import { TabNav } from "@/components/ui/tabs";

const TABS = [
  { id: "board", label: "Board", href: ROUTES.jobs, icon: Columns3 },
  { id: "list", label: "List", href: ROUTES.jobsList, icon: List },
  { id: "emails", label: "Emails", href: ROUTES.jobsEmails, icon: Mail },
] as const;

/** Applications: title and Board / List / Emails tabs, kept in place while the content scrolls. */
export function ApplicationsHeader({ active }: { active: (typeof TABS)[number]["id"] }) {
  return (
    <StickyHeader className="mb-5">
      <PageHeader
        className="mb-2"
        title="Applications"
        breadcrumbs={[{ label: "CareerPilot", href: ROUTES.dashboard }, { label: "Applications" }]}
      />
      <TabNav items={TABS} active={active} />
    </StickyHeader>
  );
}
