import { SignedInOnly } from "@/components/auth/signed-in-only";
import { AppShell } from "@/components/layout/app-shell";
import { SideNav } from "@/components/layout/side-nav";
import { TopNav } from "@/components/layout/top-nav";
import { ApplyFlowProvider } from "@/components/applications/apply-flow";
import { QueryProvider } from "@/components/providers/query-provider";

/** Signed-in area: top bar, sidebar, content. Signed-out visitors are sent to /sign-in. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <SignedInOnly>
      <QueryProvider>
        {/* The apply flow can be opened from the top bar, Home or search, so it wraps the whole shell */}
        <ApplyFlowProvider>
          <AppShell header={<TopNav />} sidebar={<SideNav />}>
            {children}
          </AppShell>
        </ApplyFlowProvider>
      </QueryProvider>
    </SignedInOnly>
  );
}
