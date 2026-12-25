const remindersAfterPlanEndsMs = 30 * 24 * 60 * 60 * 1000;

export function remindersStopAfter(planEndedAt: string | null, accountCreatedAt: string) {
  const from = Date.parse(planEndedAt ?? accountCreatedAt);
  return {
    at: new Date(from + remindersAfterPlanEndsMs).toISOString(),
    reason: planEndedAt === null ? "never_subscribed" : "plan_ended",
  } as const;
}

export type DoseReminderKind = "with_actions" | "without_actions" | "none";

export function doseReminderAt(at: string, remindersStop: string | null): DoseReminderKind {
  if (remindersStop === null) return "with_actions";
  return Date.parse(at) < Date.parse(remindersStop) ? "without_actions" : "none";
}
