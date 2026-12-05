import type { Dose } from "@capshug/contracts";

type DueClock = Pick<Dose, "localDue" | "dueAt">;

function wallOffset(dose: DueClock) {
  return Date.parse(`${dose.localDue}:00.000Z`) - Date.parse(dose.dueAt);
}

export function wallMomentOf(instant: string, dose: DueClock) {
  return new Date(Date.parse(instant) + wallOffset(dose)).toISOString().slice(0, 16);
}

export function wallTimeOf(instant: string, dose: DueClock) {
  return wallMomentOf(instant, dose).slice(11);
}

export function instantAt(date: string, time: string, dose: DueClock) {
  return new Date(Date.parse(`${date}T${time}:00.000Z`) - wallOffset(dose)).toISOString();
}

export function takenAtFor(time: string, dose: DueClock, now: string): string | null {
  const takenAt = instantAt(dose.localDue.slice(0, 10), time, dose);
  return Date.parse(takenAt) > Date.parse(now) ? null : takenAt;
}
