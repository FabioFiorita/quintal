import { planAhead, type DosesContext } from "../doses/domain.ts";
import { missedAfter } from "../doses/plan.pure.ts";
import {
  dosesSince,
  nextPlanAt,
  selfPerson,
  type DoseMove,
  type MedicineState,
} from "../medicines/domain.ts";
import { wallTimeOn } from "../medicines/occurrences.pure.ts";
import { nextDailyNoticeAt } from "../reminders/notices.pure.ts";
import { nextMonthSummaryAt } from "../rhythm/months.pure.ts";

export function doseMoves(state: MedicineState, timeZone: string, now: string): DoseMove[] {
  return state.doses.flatMap((dose) => {
    if (dose.source !== "schedule" || dose.status !== "pending" || dose.dueAt <= now) return [];
    const rule = dose.scheduleId === null ? undefined : state.rules[dose.scheduleId];
    if (!rule || rule.kind === "after_last") return [];
    const dueAt = wallTimeOn(dose.localDue.slice(0, 10), dose.localDue.slice(11), timeZone);
    if (dueAt <= now || dueAt === dose.dueAt) return [];
    const { id, version, localDue } = dose;
    return [{ id, version, dueAt, localDue, missedAfter: missedAfter(rule, timeZone, dueAt) }];
  });
}

export async function followTimeZone(context: DosesContext, timeZone: string) {
  const now = context.now();
  const person = await selfPerson(context, timeZone);
  if (person.timeZone === timeZone) return { timeZone };
  const states = await context.store.medicines(context.accountId, dosesSince(now));
  await context.store.moveTimeZone({
    personId: person.id,
    timeZone,
    at: now,
    nextPlanAt: nextPlanAt(timeZone, now),
    nextDailyNoticeAt: nextDailyNoticeAt(timeZone, now),
    nextMonthSummaryAt: nextMonthSummaryAt(timeZone, now),
    doses: states.flatMap((state) => doseMoves(state, timeZone, now)),
  });
  await planAhead(context, context.accountId, now);
  return { timeZone };
}
