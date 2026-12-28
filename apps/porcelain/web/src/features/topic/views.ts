import type { TranslationKey } from "@porcelain/i18n";

export const views = ["review", "files", "history"] as const;
export type View = (typeof views)[number];

export const viewNames: Record<View, TranslationKey> = {
  review: "view.review",
  files: "view.files",
  history: "view.history",
};

const nowInReview = ["explainer", "claims", "evidence", "changes"];

export const viewNamed = (asked: string): View | undefined =>
  views.find((view) => view === asked) ?? (nowInReview.includes(asked) ? "review" : undefined);
