import { CapshugApiError, CapshugOfflineError } from "@capshug/client";
import type { Translate } from "@capshug/i18n";
import { problemMessage as accountProblem } from "../account/problems.ts";

export function problemMessage(t: Translate, error: unknown): string {
  if (error instanceof CapshugOfflineError) return t("medicines.needsConnection");
  if (error instanceof CapshugApiError && error.body.error === "medicine_not_found") {
    return t("medicines.gone");
  }
  return accountProblem(t, error);
}

export function loadProblem(t: Translate, error: unknown): string {
  const message = problemMessage(t, error);
  return message === t("app.unexpectedError") ? t("medicines.didntLoad") : message;
}
