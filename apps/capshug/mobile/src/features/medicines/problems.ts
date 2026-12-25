import { refusal } from "@capshug/client";
import { limits, scheduleErrorCodes, type ScheduleErrorCode } from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import { problemMessage as sharedProblem } from "../account/problems.ts";

export function scheduleProblem(t: Translate, code: ScheduleErrorCode): string {
  return code === "schedule_every_too_large"
    ? t("schedule.error.schedule_every_too_large", limits.every)
    : t(`schedule.error.${code}`);
}

const isScheduleCode = (code: string): code is ScheduleErrorCode =>
  (scheduleErrorCodes as readonly string[]).includes(code);

export function problemMessage(t: Translate, error: unknown): string {
  const code = refusal(error)?.error;
  if (code !== undefined && isScheduleCode(code)) return scheduleProblem(t, code);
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
      return sharedProblem(t, error);
  }
}

export function loadProblemOf(
  problem: typeof problemMessage,
  unexpected: "medicines.didntLoad" | "today.didntLoad" | "history.didntLoad",
): typeof problemMessage {
  return (t, error) => {
    const message = problem(t, error);
    return message === t("app.unexpectedError") ? t(unexpected) : message;
  };
}

export const loadProblem = loadProblemOf(problemMessage, "medicines.didntLoad");
