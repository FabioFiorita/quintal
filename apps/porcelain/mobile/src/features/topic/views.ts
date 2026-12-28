import type { TranslationKey } from "@porcelain/i18n";

export const views = ["review", "files", "history"] as const;
export type TopicView = (typeof views)[number];

export const viewNames: Record<TopicView, TranslationKey> = {
  review: "view.review",
  files: "view.files",
  history: "view.history",
};
