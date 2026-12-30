import type { Person, UpdatePerson } from "@capshug/contracts";
import { readPerson, someoneElse } from "../features/medicines/people/domain.ts";
import { planAhead, type DosesContext } from "../features/medicines/doses/domain.ts";
import {
  courseEndIn,
  doseMoves,
  dosesSince,
  nextPlanAt,
  selfPerson,
  type OwnedPerson,
} from "../features/medicines/domain.ts";
import { nextDailyNoticeAt } from "../features/reminders/notices.pure.ts";
import { nextMonthSummaryAt } from "../features/rhythm/months.pure.ts";

async function moveToTimeZone(context: DosesContext, person: OwnedPerson, timeZone: string) {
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

export async function updatePerson(
  context: DosesContext,
  personId: string,
  changes: UpdatePerson,
): Promise<Person> {
  const person = await someoneElse(context, personId);
  if (changes.name !== undefined) {
    await context.store.renamePerson(personId, changes.name, context.now());
  }
  if (changes.timeZone !== undefined) await moveToTimeZone(context, person, changes.timeZone);
  return readPerson(context, personId);
}
