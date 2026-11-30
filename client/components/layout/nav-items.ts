import {
  Bot,
  Briefcase,
  FileText,
  FolderOpen,
  House,
  LayoutTemplate,
  Mail,
  Plug,
  Search,
  Settings,
  UserRound,
  type LucideIcon,
} from "lucide-react";

import { ROUTES } from "@/lib/routes";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Other paths that belong to this item (its tabs), so it stays highlighted there. */
  match?: string[];
  /** Shows a count next to the label: "up-next" = things waiting on Home */
  badge?: "up-next";
  /** Not built yet: shown in the sidebar but not clickable. */
  comingSoon?: boolean;
};

export type NavSection = { title?: string; items: NavItem[] };

/** The sidebar: the few places a job seeker goes every day, named after the task. Setup lives in Settings. */
export const navSections: NavSection[] = [
  {
    items: [
      { label: "Home", href: ROUTES.dashboard, icon: House, badge: "up-next" },
      { label: "Applications", href: ROUTES.jobs, icon: Briefcase },
      { label: "Find jobs", href: ROUTES.discover, icon: Search },
      { label: "Resumes", href: ROUTES.resumes, icon: FileText, match: [ROUTES.documents] },
      { label: "Email templates", href: ROUTES.templates, icon: Mail },
    ],
  },
  {
    items: [
      { label: "Settings", href: ROUTES.settings, icon: Settings, match: [ROUTES.mcp] },
    ],
  },
];

/** Pages that are a tab or a menu item rather than a sidebar link; search (Ctrl K) still finds them. */
export const otherPages: NavItem[] = [
  { label: "Resume templates", href: ROUTES.resumeTemplates, icon: LayoutTemplate },
  { label: "Resume files (Google Drive)", href: ROUTES.documents, icon: FolderOpen },
  { label: "Connections (Gmail, Google Drive)", href: ROUTES.connections, icon: Plug },
  { label: "AI assistants (MCP)", href: ROUTES.mcp, icon: Bot },
  { label: "Profile", href: ROUTES.profile, icon: UserRound },
];
