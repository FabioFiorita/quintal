import { and, asc, desc, eq, exists, inArray, lte, ne, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { chunks } from "../../../integrations/chunks.pure.ts";
import { boundParametersPerQuery, runBatch } from "../../../integrations/d1/store.ts";
import { MedicinesError, type MedicineStore } from "../domain.ts";
import { insertWhen, moveDose } from "../statements/store.ts";
import { medicines, people } from "../tables.ts";

const personColumns = {
  id: people.id,
  accountId: people.accountId,
  name: people.name,
  isSelf: people.isSelf,
  timeZone: people.timeZone,
};

export function peopleStore(
  db: DrizzleD1Database,
): Pick<
  MedicineStore,
  | "selfPerson"
  | "people"
  | "personAccount"
  | "insertPerson"
  | "renamePerson"
  | "peopleToPlan"
  | "setNextPlans"
  | "moveTimeZone"
  | "insertSelfPerson"
> {
  return {
    async selfPerson(accountId) {
      const [person] = await db
        .select(personColumns)
        .from(people)
        .where(and(eq(people.accountId, accountId), eq(people.isSelf, true)));
      return person;
    },
    async people(accountId) {
      return db
        .select(personColumns)
        .from(people)
        .where(eq(people.accountId, accountId))
        .orderBy(desc(people.isSelf), asc(people.sequence));
    },
    async personAccount(personId) {
      const [row] = await db
        .select({ accountId: people.accountId })
        .from(people)
        .where(eq(people.id, personId));
      return row?.accountId;
    },
    async insertPerson(person, createdAt, limit) {
      const result = await insertWhen(
        db,
        people,
        { ...person, createdAt, updatedAt: createdAt },
        sql`(select count(*) from ${people} where ${people.accountId} = ${person.accountId}) < ${limit}`,
      );
      if (result.meta.changes === 0) throw new MedicinesError("person_limit_reached");
    },
    async renamePerson(personId, name, updatedAt) {
      await db.update(people).set({ name, updatedAt }).where(eq(people.id, personId));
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
      await runBatch(db, statements);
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
        ...move.doses.map((dose) => moveDose(db, dose, move.at)),
        ...move.courseEnds.map(({ medicineId, courseEndsAt }) =>
          db
            .update(medicines)
            .set({ courseEndsAt, updatedAt: move.at })
            .where(eq(medicines.id, medicineId)),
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
