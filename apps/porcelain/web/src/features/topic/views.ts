import type { TranslationKey } from "@porcelain/i18n";

export const views = ["explainer", "claims", "evidence", "changes", "files", "history"] as const;
export type View = (typeof views)[number];

export const viewNames: Record<View, TranslationKey> = {
  explainer: "view.explainer",
  claims: "view.claims",
  evidence: "view.evidence",
  changes: "view.changes",
  files: "view.files",
  history: "view.history",
};
