import { CapshugApiError, CapshugOfflineError } from "@capshug/client";
import { limits, scheduleErrorCodes, type ScheduleErrorCode } from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import { problemMessage as accountProblem } from "../account/problems.ts";

export function scheduleProblem(t: Translate, code: ScheduleErrorCode): string {
  return code === "schedule_every_too_large"
    ? t("schedule.error.schedule_every_too_large", limits.every)
    : t(`schedule.error.${code}`);
}

const isScheduleCode = (code: string): code is ScheduleErrorCode =>
  (scheduleErrorCodes as readonly string[]).includes(code);

export function problemMessage(t: Translate, error: unknown): string {
  if (error instanceof CapshugOfflineError) return t("medicines.needsConnection");
  if (error instanceof CapshugApiError) {
    const code = error.body.error;
    if (isScheduleCode(code)) return scheduleProblem(t, code);
    switch (code) {
      case "medicine_not_found":
        return t("medicines.gone");
      case "medicine_changed":
        return t("medicines.changed");
      case "person_not_found":
        return t("people.gone");
      case "person_limit_reached":
        return t("people.limitReached", { max: limits.peoplePerAccount });
      case "medicine_limit_reached":
        return t("medicines.limitReached");
      case "pause_end_passed":
        return t("medicines.pauseEndPassed");
      case "course_end_needs_stock":
        return t("medicines.needsStock");
      default:
        return accountProblem(t, error);
    }
  }
  return accountProblem(t, error);
}

export function loadProblem(t: Translate, error: unknown): string {
  const message = problemMessage(t, error);
  return message === t("app.unexpectedError") ? t("medicines.didntLoad") : message;
}
