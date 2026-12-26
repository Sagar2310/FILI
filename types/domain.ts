/**
 * Core domain types for FILI.
 * Extended incrementally as feature modules (fitness, nutrition, lifestyle, AI) are added.
 */

export type ModuleStatus = "ready" | "planned";

export interface DirectoryEntry {
  path: string;
  label: string;
  summary: string;
  purpose: string;
  keyFiles: Array<{
    name: string;
    role: string;
  }>;
  category: "routing" | "ui" | "architecture" | "data";
}

export interface RoadmapModule {
  order: string;
  title: string;
  scope: string;
  status: ModuleStatus;
}

export interface ProfileSummary {
  id: string;
  displayName: string | null;
  goalFocus: "strength" | "endurance" | "mobility" | "nutrition" | "balance" | null;
  timezone: string;
  updatedAt: string;
}
