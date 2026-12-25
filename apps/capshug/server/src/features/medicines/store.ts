import { and, eq, exists, gt, inArray, isNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { doses } from "../doses/tables.ts";
import { MedicinesError, type MedicineStore, type ScheduleRevision } from "./domain.ts";
import type { CourseEndValues } from "./medicine.pure.ts";
import { peopleStore } from "./people/store.ts";
import { insertWhen, moveDose, ofPerson, ownedBy } from "./statements/store.ts";
import { loadStates } from "./states/store.ts";
import { stockStore } from "./stock/store.ts";
import { medicines, pauses, people, schedules, stockMovements } from "./tables.ts";

type ScheduleValues = typeof schedules.$inferInsert;

export function scheduleValues(medicineId: string, revision: ScheduleRevision): ScheduleValues {
  const { rule } = revision;
  const base = {
    id: revision.id,
    seriesId: revision.seriesId,
    medicineId,
    kind: rule.kind,
    startsOn: rule.startsOn,
    label: revision.label,
    effectiveFrom: revision.effectiveFrom,
    effectiveUntil: revision.effectiveUntil,
    createdAt: revision.effectiveFrom,
  };
  switch (rule.kind) {
    case "times":
      return {
        ...base,
        times: rule.times,
        everyN: rule.every,
        everyUnit: rule.unit,
        weekdays: rule.weekdays,
        cycleOn: rule.cycle?.onDays ?? null,
        cycleOff: rule.cycle?.offDays ?? null,
      };
    case "interval":
    case "after_last":
      return { ...base, times: [rule.first], everyN: rule.everyHours, everyUnit: "hour" };
    case "as_needed":
      return { ...base, times: [] };
  }
}

function currentCourse(medicineId: string, expected?: CourseEndValues) {
  return and(
    eq(medicines.id, medicineId),
    expected &&
      sql`${medicines.courseEndsAt} is ${expected.courseEndsAt} and ${medicines.courseEndsAtStock} is ${expected.courseEndsAtStock}`,
  );
}

function hasRoom(personId: string | SQL, limit: number) {
  return sql`(select count(*) from ${medicines}
    where ${medicines.status} != 'archived' and ${medicines.personId} in (
      select member.id from people member
      where member.account_id = (select asked.account_id from people asked where asked.id = ${personId})
    )) < ${limit}`;
}

export function medicineStore(binding: D1Database): MedicineStore {
  const db = drizzle(binding);

  function endOpenPauses(medicineId: string, at: string, condition?: SQL) {
    return db
      .update(pauses)
      .set({ endsAt: at })
      .where(
        and(
          condition,
          eq(pauses.medicineId, medicineId),
          lte(pauses.startsAt, at),
          or(isNull(pauses.endsAt), gt(pauses.endsAt, at)),
        ),
      );
  }

  async function deletePeople(which: SQL) {
    const gone = db.select({ id: people.id }).from(people).where(which);
    const owned = db
      .select({ id: medicines.id })
      .from(medicines)
      .where(inArray(medicines.personId, gone));
    await db.batch([
      db.delete(doses).where(inArray(doses.medicineId, owned)),
      db.delete(stockMovements).where(inArray(stockMovements.medicineId, owned)),
      db.delete(pauses).where(inArray(pauses.medicineId, owned)),
      db.delete(schedules).where(inArray(schedules.medicineId, owned)),
      db.delete(medicines).where(inArray(medicines.personId, gone)),
      db.delete(people).where(which),
    ]);
  }

  return {
    ...peopleStore(db),
    ...stockStore(db),
    medicines: (accountId, dosesSince, personId) =>
      loadStates(db, accountId, dosesSince, ofPerson(personId)),
    async medicine(accountId, medicineId, dosesSince) {
      const [state] = await loadStates(db, accountId, dosesSince, eq(medicines.id, medicineId));
      return state;
    },
    async medicineAccount(medicineId) {
      const [row] = await db
        .select({ accountId: people.accountId })
        .from(medicines)
        .innerJoin(people, eq(people.id, medicines.personId))
        .where(eq(medicines.id, medicineId));
      return row?.accountId;
    },
    async seriesMedicines(seriesIds) {
      if (seriesIds.length === 0) return new Map();
      const rows = await db
        .selectDistinct({ seriesId: schedules.seriesId, medicineId: schedules.medicineId })
        .from(schedules)
        .where(inArray(schedules.seriesId, seriesIds));
      return new Map(rows.map(({ seriesId, medicineId }) => [seriesId, medicineId]));
    },
    async countMedicines(accountId, filter) {
      const where = filter === "nonArchived" ? ne(medicines.status, "archived") : undefined;
      const [row] = await db
        .select({ total: sql<number>`count(*)` })
        .from(ownedBy(db, accountId, where).as("owned"));
      return row?.total ?? 0;
    },
    async insertMedicine(medicine, revisions, firstStock, medicineLimit) {
      const previousRowInserted = sql`changes() = 1`;
      const [result] = await db.batch([
        medicineLimit === undefined
          ? db.insert(medicines).values(medicine)
          : insertWhen(db, medicines, medicine, hasRoom(medicine.personId, medicineLimit)),
        ...revisions.map((revision) =>
          insertWhen(db, schedules, scheduleValues(medicine.id, revision), previousRowInserted),
        ),
        ...(firstStock
          ? [
              insertWhen(
                db,
                stockMovements,
                { ...firstStock, medicineId: medicine.id, createdAt: medicine.createdAt },
                previousRowInserted,
              ),
            ]
          : []),
      ]);
      if (result.meta.changes === 0) throw new MedicinesError("subscription_required");
    },
    async updateMedicine(
      { id, createdAt: _createdAt, status: _status, ...values },
      changes,
      at,
      moves,
    ) {
      const current = and(eq(medicines.id, id), eq(medicines.version, values.version - 1));
      const canEdit = exists(db.select({ id: medicines.id }).from(medicines).where(current));
      const results = await db.batch([
        db
          .update(schedules)
          .set({ effectiveUntil: at })
          .where(and(canEdit, eq(schedules.medicineId, id), inArray(schedules.id, changes.ended))),
        ...changes.relabeled.map(({ id: revisionId, label }) =>
          db
            .update(schedules)
            .set({ label })
            .where(and(canEdit, eq(schedules.id, revisionId))),
        ),
        ...changes.started.map((revision) =>
          insertWhen(db, schedules, scheduleValues(id, revision), canEdit),
        ),
        ...moves.map((move) => moveDose(db, move, at, canEdit)),
        db.update(medicines).set(values).where(current),
      ]);
      if (results.at(-1)?.meta.changes === 0) throw new MedicinesError("medicine_changed");
    },
    async savePause(medicineId, pause, updatedAt) {
      const current = and(eq(medicines.id, medicineId), ne(medicines.status, "archived"));
      const canPause = exists(db.select({ id: medicines.id }).from(medicines).where(current));
      const [, result] = await db.batch([
        insertWhen(db, pauses, { ...pause, medicineId }, canPause).onConflictDoUpdate({
          target: pauses.id,
          set: { endsAt: pause.endsAt },
        }),
        db.update(medicines).set({ status: "paused", updatedAt }).where(current),
      ]);
      if (result.meta.changes === 0) throw new MedicinesError("medicine_archived");
    },
    async activate(medicineId, action, at, medicineLimit) {
      const personId = sql`(select person_id from ${medicines} where id = ${medicineId})`;
      const canRestore = medicineLimit === undefined ? undefined : hasRoom(personId, medicineLimit);
      const allowed = action === "resume" ? ne(medicines.status, "archived") : canRestore;
      const [result] = await db.batch([
        db
          .update(medicines)
          .set({ status: "active", updatedAt: at })
          .where(and(eq(medicines.id, medicineId), allowed)),
        endOpenPauses(medicineId, at, sql`changes() = 1`),
      ]);
      if (result.meta.changes === 0) {
        throw new MedicinesError(
          action === "resume" ? "medicine_archived" : "subscription_required",
        );
      }
    },
    async archive(medicineId, span, updatedAt) {
      await db.batch([
        endOpenPauses(medicineId, updatedAt),
        db.insert(pauses).values({ ...span, medicineId }),
        db
          .update(medicines)
          .set({ status: "archived", updatedAt })
          .where(eq(medicines.id, medicineId)),
      ]);
    },
    async setCourseEnd(medicineId, end, updatedAt, expected) {
      const result = await db
        .update(medicines)
        .set({ ...end, updatedAt })
        .where(currentCourse(medicineId, expected));
      if (!result.meta.changes) throw new MedicinesError("medicine_changed");
    },
    async deleteMedicine(medicineId) {
      await db.batch([
        db.delete(doses).where(eq(doses.medicineId, medicineId)),
        db.delete(stockMovements).where(eq(stockMovements.medicineId, medicineId)),
        db.delete(pauses).where(eq(pauses.medicineId, medicineId)),
        db.delete(schedules).where(eq(schedules.medicineId, medicineId)),
        db.delete(medicines).where(eq(medicines.id, medicineId)),
      ]);
    },
    deletePerson: (personId) => deletePeople(eq(people.id, personId)),
    deleteOwnedBy: (accountId) => deletePeople(eq(people.accountId, accountId)),
  };
}
