import { takeWindow, type Dose, type ScheduleInput } from "@capshug/contracts";

export type TakeCheck =
  | { readonly kind: "take" }
  | { readonly kind: "early" }
  | { readonly kind: "veryLate"; readonly nextDoseAt: string };

export function takeCheck(
  dose: Dose,
  nextDoseAt: string | null,
  now: string,
  scheduleKind?: ScheduleInput["kind"],
): TakeCheck {
  const window = takeWindow(dose, nextDoseAt, scheduleKind);
  const at = Date.parse(now);
  if (at < window.from) return { kind: "early" };
  return window.until !== null && at >= window.until
    ? { kind: "veryLate", nextDoseAt: window.nextDoseAt }
    : { kind: "take" };
}
