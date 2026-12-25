import { dayAndMonth } from "@quintal/i18n/days";
import { CapshugOfflineError, refusal } from "@capshug/client";
import type { Locale, Translate } from "@capshug/i18n";
import { problemMessage } from "../medicines/problems.ts";

export type ReadingProblem =
  | { readonly kind: "limit"; readonly date: string; readonly message: string }
  | { readonly kind: "offline"; readonly message: string }
  | { readonly kind: "failed"; readonly message: string };

export function readingProblem(t: Translate, locale: Locale, error: unknown): ReadingProblem {
  if (error instanceof CapshugOfflineError) return { kind: "offline", message: t("aiAdd.offline") };
  const refused = refusal(error);
  if (refused?.error === "ai_limit_reached") {
    const date = dayAndMonth(locale, refused.resetsAt);
    return { kind: "limit", date, message: t("aiAdd.limitReached", { date }) };
  }
  if (refused?.error === "ai_failed") {
    return { kind: "failed", message: t("aiAdd.failed") };
  }
  return { kind: "failed", message: problemMessage(t, error) };
}
