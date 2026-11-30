import type { Metadata } from "next";

import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { ResumeDetailsSettings } from "@/components/settings/resume-details-settings";
import { SettingsHeader } from "@/components/settings/settings-header";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return (
    <>
      <SettingsHeader active="general" description="Details you reuse in resumes and emails, and your accent colour." />
      <div className="@container flex max-w-4xl flex-col gap-6">
        <ResumeDetailsSettings />
        <AppearanceSettings />
      </div>
    </>
  );
}
