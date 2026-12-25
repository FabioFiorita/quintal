import { refusal } from "@capshug/client";
import type { Translate } from "@capshug/i18n";
import { problemMessage as medicineProblem } from "../medicines/problems.ts";

export function problemMessage(t: Translate, error: unknown): string {
  switch (refusal(error)?.error) {
    case "dose_changed":
      return t("today.doseChanged");
    case "dose_not_found":
      return t("today.doseGone");
    case "medicine_paused":
      return t("today.medicinePaused");
    case "medicine_finished":
      return t("today.medicineFinished");
    default:
      return medicineProblem(t, error);
  }
}

export function loadProblem(t: Translate, error: unknown): string {
  const message = problemMessage(t, error);
  return message === t("app.unexpectedError") ? t("today.didntLoad") : message;
}
