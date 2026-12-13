import { doseWindows, type Dose, type ScheduleInput } from "@capshug/contracts";

const minute = 60_000;

export const veryLateShare = 0.9;

export type TakeCheck =
  | { readonly kind: "take" }
  | { readonly kind: "early" }
  | { readonly kind: "veryLate"; readonly nextDoseAt: string };

function nextDoseAfter(dose: Dose, nextDoseAt: string | null) {
  if (dose.missedAt === null || nextDoseAt === null) return null;
  return Date.parse(nextDoseAt) > Date.parse(dose.dueAt) ? nextDoseAt : dose.missedAt;
}

export function takeCheck(
  dose: Dose,
  nextDoseAt: string | null,
  now: string,
  scheduleKind?: ScheduleInput["kind"],
): TakeCheck {
  const due = Date.parse(dose.dueAt);
  const at = Date.parse(now);
  if (due - at > doseWindows.earlyBeforeMinutes * minute) return { kind: "early" };
  if (scheduleKind === "after_last") return { kind: "take" };
  const next = nextDoseAfter(dose, nextDoseAt);
  if (next === null) return { kind: "take" };
  const gap = Date.parse(next) - due;
  return gap > 0 && at - due >= gap * veryLateShare
    ? { kind: "veryLate", nextDoseAt: next }
    : { kind: "take" };
}
