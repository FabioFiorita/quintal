import type { Dose } from "@capshug/contracts";

type DueClock = Pick<Dose, "localDue" | "dueAt">;

function wallOffset(dose: DueClock) {
  return Date.parse(`${dose.localDue}:00.000Z`) - Date.parse(dose.dueAt);
}

export function wallTimeOf(instant: string, dose: DueClock) {
  return new Date(Date.parse(instant) + wallOffset(dose)).toISOString().slice(11, 16);
}

export function takenAtFor(time: string, dose: DueClock, now: string): string | null {
  const takenAt = Date.parse(`${dose.localDue.slice(0, 10)}T${time}:00.000Z`) - wallOffset(dose);
  return takenAt > Date.parse(now) ? null : new Date(takenAt).toISOString();
}
