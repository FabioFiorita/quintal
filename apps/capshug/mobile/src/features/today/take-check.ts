import { doseWindows, type Dose } from "@capshug/contracts";

const minute = 60_000;

export const veryLateShare = 0.9;

export type TakeCheck = "take" | "early" | "veryLate";

export function takeCheck(dose: Dose, nextDoseAt: string | null, now: string): TakeCheck {
  const due = Date.parse(dose.dueAt);
  const at = Date.parse(now);
  if (due - at > doseWindows.earlyBeforeMinutes * minute) return "early";
  if (dose.missedAt === null || nextDoseAt === null) return "take";
  const next = Date.parse(dose.missedAt);
  if (next !== Date.parse(nextDoseAt)) return "take";
  const gap = next - due;
  return gap > 0 && at - due >= gap * veryLateShare ? "veryLate" : "take";
}
