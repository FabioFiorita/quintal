import { CapshugApiError } from "@capshug/client";
import type { Translate } from "@capshug/i18n";
import { problemMessage as doseProblem } from "../today/problems.ts";

export function problemMessage(t: Translate, error: unknown): string {
  if (error instanceof CapshugApiError) {
    switch (error.body.error) {
      case "dose_not_found":
        return t("history.doseGone");
      case "refill_not_found":
        return t("history.refillGone");
      default:
        return doseProblem(t, error);
    }
  }
  return doseProblem(t, error);
}

export function loadProblem(t: Translate, error: unknown): string {
  const message = problemMessage(t, error);
  return message === t("app.unexpectedError") ? t("history.didntLoad") : message;
}
