"use client";

import { createContext, useContext } from "react";
import { createPortal } from "react-dom";

export const AdminHeaderActionsContext = createContext<HTMLDivElement | null>(null);

/**
 * Portals page-specific header actions (e.g. "+ Add new course") into the
 * fixed AdminShell header bar directly to the left of the notification bell.
 */
export function AdminHeaderActions({ children }: { children: React.ReactNode }) {
  const container = useContext(AdminHeaderActionsContext);
  if (!container) return null;
  return createPortal(children, container);
}
