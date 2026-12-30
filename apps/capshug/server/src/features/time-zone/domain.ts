import { planAhead, type DosesContext } from "../medicines/doses/domain.ts";
import {
  courseEndIn,
  doseMoves,
  dosesSince,
  nextPlanAt,
  selfPerson,
  type OwnedPerson,
} from "../medicines/domain.ts";
import { nextDailyNoticeAt } from "../reminders/notices.pure.ts";
import { nextMonthSummaryAt } from "../rhythm/months.pure.ts";

export async function moveToTimeZone(context: DosesContext, person: OwnedPerson, timeZone: string) {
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
    courseEnds: states.flatMap((state) => {
      const courseEndsAt = courseEndIn(state, timeZone, now);
      return courseEndsAt === null || courseEndsAt === state.medicine.courseEndsAt
        ? []
        : [{ medicineId: state.medicine.id, courseEndsAt }];
    }),
  });
  await planAhead(context, context.accountId, now);
}

export async function followTimeZone(context: DosesContext, timeZone: string) {
  await moveToTimeZone(context, await selfPerson(context, timeZone), timeZone);
  return { timeZone };
}
