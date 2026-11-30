import { Bot, Plug, SlidersHorizontal } from "lucide-react";

import { ROUTES } from "@/lib/routes";
import { PageHeader } from "@/components/ui/page-header";
import { TabNav } from "@/components/ui/tabs";

const TABS = [
  { id: "general", label: "General", href: ROUTES.settings, icon: SlidersHorizontal },
  { id: "connections", label: "Connections", href: ROUTES.connections, icon: Plug },
  { id: "assistants", label: "AI assistants", href: ROUTES.mcp, icon: Bot },
] as const;

/** Settings: title and General / Connections / AI assistants tabs. */
export function SettingsHeader({ active, description }: { active: (typeof TABS)[number]["id"]; description?: string }) {
  return (
    <div className="mb-5">
      <PageHeader
        className="mb-2"
        title="Settings"
        description={description}
        breadcrumbs={[{ label: "CareerPilot", href: ROUTES.dashboard }, { label: "Settings" }]}
      />
      <TabNav items={TABS} active={active} />
    </div>
  );
}
