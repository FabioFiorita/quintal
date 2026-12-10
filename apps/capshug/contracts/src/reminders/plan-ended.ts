export const remindersAfterPlanEndsMs = 30 * 24 * 60 * 60 * 1000;

export function remindersStopAt(planEndedAt: string) {
  return new Date(Date.parse(planEndedAt) + remindersAfterPlanEndsMs).toISOString();
}

export type DoseReminderKind = "with_actions" | "without_actions" | "none";

export function doseReminderAt(at: string, remindersStop: string | null): DoseReminderKind {
  if (remindersStop === null) return "with_actions";
  return Date.parse(at) < Date.parse(remindersStop) ? "without_actions" : "none";
}
