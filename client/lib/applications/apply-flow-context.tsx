"use client";

import { createContext, use } from "react";

/** Opens the apply flow from anywhere in the app: the Create menu, Home's link box, search (Ctrl K). */
export type ApplyFlowControls = { openApplyFlow: (link?: string) => void };

export const ApplyFlowContext = createContext<ApplyFlowControls | null>(null);

export function useApplyFlow(): ApplyFlowControls {
  const controls = use(ApplyFlowContext);
  if (!controls) throw new Error("useApplyFlow must be used inside ApplyFlowProvider");
  return controls;
}
