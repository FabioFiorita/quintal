import { localDueOf, wallTimeOn, type Dose } from "@capshug/contracts";

type DueClock = Pick<Dose, "localDue" | "dueAt">;

function wallOffset(dose: DueClock) {
  return Date.parse(`${dose.localDue}:00.000Z`) - Date.parse(dose.dueAt);
}

export function wallMomentOf(instant: string, dose: DueClock, timeZone?: string | null) {
  if (timeZone) return localDueOf(instant, timeZone);
  return new Date(Date.parse(instant) + wallOffset(dose)).toISOString().slice(0, 16);
}

export function wallTimeOf(instant: string, dose: DueClock, timeZone?: string | null) {
  return wallMomentOf(instant, dose, timeZone).slice(11);
}

export function instantAt(date: string, time: string, dose: DueClock, timeZone?: string | null) {
  if (timeZone) return wallTimeOn(date, time, timeZone);
  return new Date(Date.parse(`${date}T${time}:00.000Z`) - wallOffset(dose)).toISOString();
}

export function takenAtFor(
  time: string,
  dose: DueClock,
  now: string,
  timeZone?: string | null,
): string | null {
  const localNow = wallMomentOf(now, dose, timeZone);
  if (timeZone && time === localNow.slice(11))
    return new Date(Math.floor(Date.parse(now) / 60000) * 60000).toISOString();
  const today = localNow.slice(0, 10);
  const dueDate = dose.localDue.slice(0, 10);
  if (today !== dueDate) {
    const candidate = instantAt(today, time, dose, timeZone);
    if (Date.parse(candidate) >= Date.parse(dose.dueAt) && Date.parse(candidate) <= Date.parse(now))
      return candidate;
  }
  const takenAt = instantAt(dueDate, time, dose, timeZone);
  return Date.parse(takenAt) > Date.parse(now) ? null : takenAt;
}
