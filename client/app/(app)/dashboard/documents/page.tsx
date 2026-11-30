import { Suspense } from "react";
import type { Metadata } from "next";

import { DriveConnectionCard } from "@/components/drive/drive-connection-card";
import { DriveDocuments } from "@/components/drive/drive-documents";
import { DriveResultMessage } from "@/components/drive/drive-result-message";
import { ResumesHeader } from "@/components/resumes/resumes-header";

export const metadata: Metadata = {
  title: "Resume files",
};

export default function DocumentsPage() {
  return (
    <>
      <ResumesHeader active="files" description="PDFs you saved to Google Drive from CareerPilot." />
      <div className="@container flex flex-col gap-4">
        {/* Reads ?drive=… after Google's consent screen */}
        <Suspense fallback={null}>
          <DriveResultMessage />
        </Suspense>
        <DriveConnectionCard />
        <DriveDocuments />
      </div>
    </>
  );
}
