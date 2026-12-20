import { and, asc, eq, exists, inArray, lte, ne } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { boundParametersPerQuery, chunks } from "../../doses/store.ts";
import { doses } from "../../doses/tables.ts";
import type { MedicineStore } from "../domain.ts";
import { medicines, people } from "../tables.ts";

export function peopleStore(
  db: DrizzleD1Database,
): Pick<
  MedicineStore,
  "selfPerson" | "peopleToPlan" | "setNextPlans" | "moveTimeZone" | "insertSelfPerson"
> {
  return {
    async selfPerson(accountId) {
      const [person] = await db
        .select({ id: people.id, accountId: people.accountId, timeZone: people.timeZone })
        .from(people)
        .where(and(eq(people.accountId, accountId), eq(people.isSelf, true)));
      return person;
    },
    async peopleToPlan(now, limit) {
      return db
        .select({
          id: people.id,
          accountId: people.accountId,
          timeZone: people.timeZone,
          hasMedicines: exists(
            db
              .select({ id: medicines.id })
              .from(medicines)
              .where(and(eq(medicines.personId, people.id), ne(medicines.status, "archived"))),
          ).mapWith(Boolean),
        })
        .from(people)
        .where(lte(people.nextPlanAt, now))
        .orderBy(asc(people.nextPlanAt))
        .limit(limit);
    },
    async setNextPlans(plans) {
      const byInstant = Map.groupBy(plans, ({ nextPlanAt }) => nextPlanAt);
      const statements = [...byInstant].flatMap(([nextPlanAt, group]) =>
        chunks(
          group.map(({ personId }) => personId),
          boundParametersPerQuery - 1,
        ).map((ids) => db.update(people).set({ nextPlanAt }).where(inArray(people.id, ids))),
      );
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
    },
    async moveTimeZone(move) {
      await db.batch([
        db
          .update(people)
          .set({
            timeZone: move.timeZone,
            nextPlanAt: move.nextPlanAt,
            nextDailyNoticeAt: move.nextDailyNoticeAt,
            nextMonthSummaryAt: move.nextMonthSummaryAt,
            updatedAt: move.at,
          })
          .where(eq(people.id, move.personId)),
        ...move.doses.map((dose) =>
          db
            .update(doses)
            .set({
              dueAt: dose.dueAt,
              localDue: dose.localDue,
              missedAfter: dose.missedAfter,
              nextNotifyAt: dose.dueAt,
              version: dose.version + 1,
              updatedAt: move.at,
            })
            .where(
              and(
                eq(doses.id, dose.id),
                eq(doses.version, dose.version),
                eq(doses.status, "pending"),
              ),
            ),
        ),
      ]);
    },
    async insertSelfPerson(person, createdAt) {
      await db
        .insert(people)
        .values({ ...person, name: "", isSelf: true, createdAt, updatedAt: createdAt })
        .onConflictDoNothing();
    },
  };
}
