import { Suspense } from "react";
import type { Metadata } from "next";

import { DriveConnectionCard } from "@/components/drive/drive-connection-card";
import { DriveResultMessage } from "@/components/drive/drive-result-message";
import { GmailConnectionCard } from "@/components/gmail/gmail-connection-card";
import { SettingsHeader } from "@/components/settings/settings-header";

export const metadata: Metadata = {
  title: "Connections",
};

/** The accounts CareerPilot works with, set up once: Gmail for sending, Drive for resume PDFs. */
export default function ConnectionsPage() {
  return (
    <>
      <SettingsHeader active="connections"
        description="Connect Gmail to send applications from your own address, and Google Drive to save resume PDFs." />
      <div className="@container flex max-w-4xl flex-col gap-4">
        {/* Reads ?drive=… after Google's consent screen */}
        <Suspense fallback={null}>
          <DriveResultMessage />
        </Suspense>
        <GmailConnectionCard />
        <DriveConnectionCard />
      </div>
    </>
  );
}
