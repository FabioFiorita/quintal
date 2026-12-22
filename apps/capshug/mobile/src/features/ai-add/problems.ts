import { CapshugApiError, CapshugOfflineError } from "@capshug/client";
import type { Locale, Translate } from "@capshug/i18n";
import type { SpeechErrorCode } from "@quintal/integrations/speech";
import { problemMessage } from "../medicines/problems.ts";

function resetDay(resetsAt: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(Date.parse(resetsAt));
}

export type ReadingProblem =
  | { readonly kind: "limit"; readonly date: string; readonly message: string }
  | { readonly kind: "offline"; readonly message: string }
  | { readonly kind: "failed"; readonly message: string };

export function readingProblem(t: Translate, locale: Locale, error: unknown): ReadingProblem {
  if (error instanceof CapshugOfflineError) return { kind: "offline", message: t("aiAdd.offline") };
  if (error instanceof CapshugApiError && error.body.error === "ai_limit_reached") {
    const date = error.resetsAt === null ? "" : resetDay(error.resetsAt, locale);
    return { kind: "limit", date, message: t("aiAdd.limitReached", { date }) };
  }
  if (error instanceof CapshugApiError && error.body.error === "ai_failed") {
    return { kind: "failed", message: t("aiAdd.failed") };
  }
  return { kind: "failed", message: problemMessage(t, error) };
}

export function speechProblem(t: Translate, code: SpeechErrorCode) {
  switch (code) {
    case "permission_denied":
      return t("aiAdd.micDenied");
    case "no_speech":
      return t("aiAdd.noSpeech");
    case "failed":
    case "not_supported":
      return t("aiAdd.speechFailed");
  }
}
