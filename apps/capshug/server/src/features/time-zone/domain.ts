import { planAhead, type DosesContext } from "../doses/domain.ts";
import { doseMoves, dosesSince, nextPlanAt, selfPerson, type Person } from "../medicines/domain.ts";
import { nextDailyNoticeAt } from "../reminders/notices.pure.ts";
import { nextMonthSummaryAt } from "../rhythm/months.pure.ts";

export async function moveToTimeZone(context: DosesContext, person: Person, timeZone: string) {
  if (person.timeZone === timeZone) return;
  const now = context.now();
  const states = await context.store.medicines(context.accountId, dosesSince(now), person.id);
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
}

export async function followTimeZone(context: DosesContext, timeZone: string) {
  await moveToTimeZone(context, await selfPerson(context, timeZone), timeZone);
  return { timeZone };
}
