import type { DosesContext } from "../doses/domain.ts";
import { dosesSince } from "../medicines/domain.ts";
import { addDays, localDateOf } from "../medicines/occurrences.pure.ts";
import { settledDoses, streakDays } from "../reports/domain.ts";
import { longestStreak, streakLookbackDays } from "../reports/report.pure.ts";
import {
  monthAgainstMonth,
  monthSpans,
  onTimeShare,
  rhythmCalendar,
  takenCount,
  type Rhythm,
} from "./rhythm.pure.ts";

const utc = "UTC";
const firstDay = "1970-01-02";
const takenEarlyDays = 2;

export async function readRhythm(context: DosesContext): Promise<Rhythm> {
  const now = context.now();
  const [person, states] = await Promise.all([
    context.store.selfPerson(context.accountId),
    context.store.medicines(context.accountId, dosesSince(now)),
  ]);
  const timeZone = person?.timeZone ?? utc;
  const today = localDateOf(now, timeZone);
  const scope = { timeZone, medicineId: undefined, now };
  const settled = person
    ? await settledDoses(context, scope, firstDay, addDays(today, takenEarlyDays))
    : [];
  const past = settled.filter(({ date }) => date <= today);
  const lookbackStart = addDays(today, 1 - streakLookbackDays);
  const current = person
    ? await streakDays(context, scope, today, {
        fromDate: lookbackStart,
        doses: past.filter(({ date }) => date >= lookbackStart),
      })
    : 0;
  const spans = monthSpans(today);
  return {
    today,
    timeZone: person?.timeZone ?? null,
    streak: { current, longest: Math.max(current, longestStreak(past)) },
    onTimePercent: onTimeShare(past),
    takenTotal: takenCount(settled),
    calendar: rhythmCalendar(past, today),
    months: {
      ...spans,
      byMedicine: monthAgainstMonth(
        past,
        spans,
        states.map(({ medicine }) => ({
          medicineId: medicine.id,
          name: medicine.name,
          color: medicine.color,
        })),
      ),
    },
  };
}
