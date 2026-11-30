import type { Metadata } from "next";

import { McpInstallGuide } from "@/components/mcp/mcp-install-guide";
import { SettingsHeader } from "@/components/settings/settings-header";

export const metadata: Metadata = {
  title: "AI assistants",
};

export default function McpPage() {
  return (
    <>
      <SettingsHeader active="assistants"
        description="Use CareerPilot inside your AI assistant. Search jobs, tailor resumes and send applications without leaving the chat." />
      <div className="@container flex max-w-4xl flex-col gap-6">
        <McpInstallGuide />
      </div>
    </>
  );
}
