import { localDate, wallTimeIn } from "../../ui/dates.ts";
import type { Dose } from "@capshug/contracts";

type DueClock = Pick<Dose, "localDue" | "dueAt">;

function wallOffset(dose: DueClock) {
  return Date.parse(`${dose.localDue}:00.000Z`) - Date.parse(dose.dueAt);
}

export function wallMomentOf(instant: string, dose: DueClock, timeZone?: string | null) {
  const at = Date.parse(instant);
  if (timeZone) return `${localDate(at, timeZone)}T${wallTimeIn(instant, timeZone)}`;
  return new Date(at + wallOffset(dose)).toISOString().slice(0, 16);
}

export function wallTimeOf(instant: string, dose: DueClock, timeZone?: string | null) {
  return wallMomentOf(instant, dose, timeZone).slice(11);
}

export function instantAt(date: string, time: string, dose: DueClock, timeZone?: string | null) {
  const wall = Date.parse(`${date}T${time}:00.000Z`);
  const candidate = new Date(wall - wallOffset(dose)).toISOString();
  if (!timeZone) return candidate;
  const actual = wallMomentOf(candidate, dose, timeZone);
  const correction = wall - Date.parse(`${actual}:00.000Z`);
  return new Date(Date.parse(candidate) + correction).toISOString();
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
