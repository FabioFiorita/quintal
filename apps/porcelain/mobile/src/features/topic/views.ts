import type { TranslationKey } from "@porcelain/i18n";

export const views = ["explainer", "claims", "evidence", "changes", "history"] as const;
export type TopicView = (typeof views)[number];

export const viewNames: Record<TopicView, TranslationKey> = {
  explainer: "view.explainer",
  claims: "view.claims",
  evidence: "view.evidence",
  changes: "view.changes",
  history: "view.history",
};
