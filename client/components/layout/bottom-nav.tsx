"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase, FileText, House, Menu, Send } from "lucide-react";

import { useApplyFlow } from "@/lib/applications/apply-flow-context";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useSidebar } from "./app-shell";

const LINKS = [
  { label: "Home", href: ROUTES.dashboard, icon: House, exact: true },
  { label: "Applications", href: ROUTES.jobs, icon: Briefcase, exact: false },
  { label: "Resumes", href: ROUTES.resumes, icon: FileText, exact: false },
] as const;

const itemClass =
  "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-focus [&_svg]:size-5";

/**
 * Phones only: the main places and the Apply action always in view at the bottom (hidden menus are found far less
 * often). "More" opens the full sidebar.
 */
export function BottomNav() {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-stretch border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      {/* With cacheComponents, reading the URL needs a Suspense boundary */}
      <Suspense fallback={<Items pathname={null} />}>
        <ItemsWithPath />
      </Suspense>
    </nav>
  );
}

function ItemsWithPath() {
  return <Items pathname={usePathname()} />;
}

function Items({ pathname }: { pathname: string | null }) {
  const { toggle } = useSidebar();
  const { openApplyFlow } = useApplyFlow();
  const active = (href: string, exact: boolean) =>
    !!pathname && (exact ? pathname === href : pathname.startsWith(href) || (href === ROUTES.resumes && pathname.startsWith(ROUTES.documents)));
  const link = ({ label, href, icon: Icon, exact }: (typeof LINKS)[number]) => (
    <Link key={href} href={href} aria-current={active(href, exact) ? "page" : undefined}
      className={cn(itemClass, active(href, exact) ? "text-selected-text" : "text-subtle hover:text-foreground")}>
      <Icon aria-hidden /> <span className="max-w-full truncate">{label}</span>
    </Link>
  );

  return (
    <>
      {link(LINKS[0])}
      {link(LINKS[1])}
      <button type="button" onClick={() => openApplyFlow()} className={cn(itemClass, "text-subtle")}>
        <span className="flex size-9 items-center justify-center rounded-full bg-brand text-inverse shadow-raised [&_svg]:size-4">
          <Send aria-hidden />
        </span>
        <span>Apply</span>
      </button>
      {link(LINKS[2])}
      <button type="button" onClick={toggle} aria-controls="app-sidebar" className={cn(itemClass, "text-subtle hover:text-foreground")}>
        <Menu aria-hidden /> <span>More</span>
      </button>
    </>
  );
}
