import type { Dose, EditDose, EditedDoseStatus } from "@capshug/contracts";
import { instantAt, wallMomentOf } from "../today/clock-time.ts";

export type StatusChoice = EditedDoseStatus | "open";

export interface DoseDraft {
  readonly status: StatusChoice;
  readonly date: string;
  readonly time: string;
  readonly amount: number;
}

export function statusChoiceOf(dose: Dose): StatusChoice {
  return dose.status === "pending" || dose.status === "late" ? "open" : dose.status;
}

export function statusChoices(dose: Dose, now: string): readonly StatusChoice[] {
  if (dose.source === "as_needed") return [];
  const canMiss = dose.missedAt !== null && Date.parse(dose.missedAt) <= Date.parse(now);
  return [
    ...(statusChoiceOf(dose) === "open" ? (["open"] as const) : []),
    "taken",
    "skipped",
    ...(canMiss ? (["missed"] as const) : []),
  ];
}

export function draftOf(dose: Dose): Omit<DoseDraft, "amount"> {
  const moment = wallMomentOf(dose.takenAt ?? dose.dueAt, dose);
  return { status: statusChoiceOf(dose), date: moment.slice(0, 10), time: moment.slice(11) };
}

export function takenAtOf(dose: Dose, draft: DoseDraft) {
  return draft.status === "taken" ? instantAt(draft.date, draft.time, dose) : null;
}

export function doseEdit(dose: Dose, draft: DoseDraft): EditDose | null {
  const started = draftOf(dose);
  const taken = draft.status === "taken";
  const moved =
    taken &&
    (started.status !== "taken" || draft.date !== started.date || draft.time !== started.time);
  const takenAt = takenAtOf(dose, draft);
  const edit = {
    ...(draft.status !== started.status && draft.status !== "open" ? { status: draft.status } : {}),
    ...(moved && takenAt !== null ? { takenAt } : {}),
    ...(taken && draft.amount !== dose.amount ? { amount: draft.amount } : {}),
  };
  return Object.keys(edit).length === 0 ? null : { version: dose.version, ...edit };
}
