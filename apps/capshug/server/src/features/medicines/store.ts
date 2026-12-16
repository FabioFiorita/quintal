import {
  and,
  asc,
  desc,
  eq,
  exists,
  getTableColumns,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { CourseEnd, Refill } from "./medicine.pure.ts";
import { drizzle } from "drizzle-orm/d1";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import {
  MedicinesError,
  type MedicineRecord,
  type MedicineState,
  type MedicineStore,
  type ScheduleRevision,
  type StockMovement,
} from "./domain.ts";
import { boundParametersPerQuery, chunks, doseColumns, doseRecordOf } from "../doses/store.ts";
import { doses } from "../doses/tables.ts";
import {
  medicineColumns,
  refillColumns,
  medicines,
  pauses,
  people,
  schedules,
  stockMovements,
} from "./tables.ts";

type ScheduleRow = typeof schedules.$inferSelect;
type ScheduleValues = typeof schedules.$inferInsert;

export function revisionOf(row: ScheduleRow): ScheduleRevision {
  const base = {
    id: row.id,
    seriesId: row.seriesId,
    label: row.label,
    effectiveFrom: row.effectiveFrom,
    effectiveUntil: row.effectiveUntil,
  };
  const [first = { time: "00:00", amount: 1 }] = row.times;
  switch (row.kind) {
    case "times":
      return {
        ...base,
        rule: {
          kind: "times",
          startsOn: row.startsOn,
          times: row.times,
          every: row.everyN ?? 1,
          unit: row.everyUnit === "hour" || row.everyUnit === null ? "day" : row.everyUnit,
          weekdays: row.weekdays,
          cycle:
            row.cycleOn === null || row.cycleOff === null
              ? null
              : { onDays: row.cycleOn, offDays: row.cycleOff },
        },
      };
    case "interval":
    case "after_last":
      return {
        ...base,
        rule: { kind: row.kind, startsOn: row.startsOn, everyHours: row.everyN ?? 1, first },
      };
    case "as_needed":
      return { ...base, rule: { kind: "as_needed", startsOn: row.startsOn } };
  }
}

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

function currentCourse(medicineId: string, expected?: CourseEnd) {
  return and(
    eq(medicines.id, medicineId),
    expected &&
      sql`${medicines.courseEndsAt} is ${expected.courseEndsAt} and ${medicines.courseEndsAtStock} is ${expected.courseEndsAtStock}`,
  );
}

function currentStock(medicineId: string, count: number | null) {
  const current = sql`(select case when ${medicines.countsStock} then
        (select round(coalesce(sum(${stockMovements.quantity}),0),3) from ${stockMovements} where ${stockMovements.medicineId} = ${medicineId})
        end from ${medicines} where ${medicines.id} = ${medicineId})`;
  return sql`${current} is ${count}`;
}

function currentRefill({ id, medicineId }: Refill, previous?: Refill) {
  return and(
    eq(stockMovements.id, id),
    eq(stockMovements.medicineId, medicineId),
    eq(stockMovements.kind, "refill"),
    previous && eq(stockMovements.quantity, previous.quantity),
    previous && eq(stockMovements.occurredAt, previous.occurredAt),
    previous &&
      sql`${stockMovements.priceCents} is ${previous.priceCents} and ${stockMovements.currency} is ${previous.currency}`,
  );
}

export function medicineStore(binding: D1Database): MedicineStore {
  const db = drizzle(binding);

  function insertWhen<Table extends SQLiteTable>(
    table: Table,
    row: Table["$inferInsert"],
    condition: SQL,
  ) {
    const fields: Record<string, unknown> = row;
    const values = Object.entries(getTableColumns(table)).map(([key, column]) =>
      sql.param(fields[key] ?? null, column),
    );
    return db.insert(table).select(sql`select ${sql.join(values, sql`, `)} where ${condition}`);
  }

  function hasRoom(personId: string | SQL, limit: number) {
    return sql`(select count(*) from ${medicines}
      where ${medicines.personId} = ${personId} and ${medicines.status} != 'archived') < ${limit}`;
  }

  function ownedBy(accountId: string, filter?: SQL) {
    return db
      .select({ id: medicines.id })
      .from(medicines)
      .innerJoin(people, eq(people.id, medicines.personId))
      .where(and(eq(people.accountId, accountId), filter));
  }

  async function load(
    accountId: string,
    dosesSince: string,
    medicineId?: string,
  ): Promise<MedicineState[]> {
    const byId = medicineId ? eq(medicines.id, medicineId) : undefined;
    const mine = and(eq(people.accountId, accountId), byId);
    const owned = ownedBy(accountId, byId);
    const recentDoses = and(
      inArray(doses.medicineId, owned),
      or(gte(doses.dueAt, dosesSince), eq(doses.status, "pending")),
    );
    const [rows, current, totals, markRows, pauseRows, doseRows, doseRevisions, anchorRows] =
      await db.batch([
        db
          .select({ ...medicineColumns, timeZone: people.timeZone })
          .from(medicines)
          .innerJoin(people, eq(people.id, medicines.personId))
          .where(mine),
        db
          .select()
          .from(schedules)
          .where(and(inArray(schedules.medicineId, owned), isNull(schedules.effectiveUntil)))
          .orderBy(asc(schedules.sequence)),
        db
          .select({
            medicineId: stockMovements.medicineId,
            total: sql<number>`coalesce(sum(${stockMovements.quantity}), 0)`,
          })
          .from(stockMovements)
          .where(inArray(stockMovements.medicineId, owned))
          .groupBy(stockMovements.medicineId),
        db
          .select({
            medicineId: stockMovements.medicineId,
            priceCents: stockMovements.priceCents,
            currency: stockMovements.currency,
          })
          .from(stockMovements)
          .where(and(inArray(stockMovements.medicineId, owned), ne(stockMovements.kind, "dose")))
          .orderBy(asc(stockMovements.sequence)),
        db
          .select()
          .from(pauses)
          .where(
            and(
              inArray(pauses.medicineId, owned),
              or(isNull(pauses.endsAt), gte(pauses.endsAt, dosesSince)),
            ),
          )
          .orderBy(desc(pauses.startsAt), desc(pauses.sequence)),
        db
          .select(doseColumns)
          .from(doses)
          .leftJoin(schedules, eq(schedules.id, doses.scheduleId))
          .where(recentDoses)
          .orderBy(asc(doses.dueAt), asc(doses.sequence)),
        db
          .select()
          .from(schedules)
          .where(
            inArray(
              schedules.id,
              db
                .select({ id: sql<string>`${doses.scheduleId}` })
                .from(doses)
                .where(and(recentDoses, isNotNull(doses.scheduleId))),
            ),
          ),
        db
          .select({
            seriesId: sql<string>`${doses.seriesId}`,
            at: sql<string>`max(case when ${doses.status} = 'taken' then ${doses.takenAt} else ${doses.dueAt} end)`,
          })
          .from(doses)
          .where(
            and(
              inArray(
                doses.seriesId,
                db
                  .select({ seriesId: schedules.seriesId })
                  .from(schedules)
                  .where(
                    and(
                      inArray(schedules.medicineId, owned),
                      eq(schedules.kind, "after_last"),
                      isNull(schedules.effectiveUntil),
                    ),
                  ),
              ),
              inArray(doses.status, ["taken", "skipped", "missed"]),
            ),
          )
          .groupBy(doses.seriesId),
      ]);
    const anchors = Object.fromEntries(anchorRows.map(({ seriesId, at }) => [seriesId, at]));
    return rows.map(({ timeZone, ...medicine }) => {
      const revisions = [...current, ...doseRevisions].filter(
        (row) => row.medicineId === medicine.id,
      );
      const seriesIds = new Set(revisions.map(({ seriesId }) => seriesId));
      const stock = totals.find((total) => total.medicineId === medicine.id);
      return {
        medicine: medicine satisfies MedicineRecord,
        timeZone,
        schedules: current.filter((row) => row.medicineId === medicine.id).map(revisionOf),
        doses: doseRows.filter((row) => row.medicineId === medicine.id).map(doseRecordOf),
        rules: Object.fromEntries(revisions.map((row) => [row.id, revisionOf(row).rule])),
        anchors: Object.fromEntries(
          Object.entries(anchors).filter(([seriesId]) => seriesIds.has(seriesId)),
        ),
        stockTotal: stock?.total ?? 0,
        stockMarks: markRows
          .filter((mark) => mark.medicineId === medicine.id)
          .map(({ priceCents, currency }) => ({ priceCents, currency })),
        pauses: pauseRows.filter((pause) => pause.medicineId === medicine.id),
      };
    });
  }

  function correctionInsert(medicineId: string, correction: StockMovement | null) {
    return correction
      ? [
          insertWhen(
            stockMovements,
            { ...correction, medicineId, createdAt: correction.occurredAt },
            sql`changes() = 1`,
          ),
        ]
      : [];
  }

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
    medicines: (accountId, dosesSince) => load(accountId, dosesSince),
    async medicine(accountId, medicineId, dosesSince) {
      const [state] = await load(accountId, dosesSince, medicineId);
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
    async movementMedicine(movementId) {
      const [row] = await db
        .select({ medicineId: stockMovements.medicineId })
        .from(stockMovements)
        .where(eq(stockMovements.id, movementId));
      return row?.medicineId;
    },
    async countMedicines(accountId, filter) {
      const where = filter === "nonArchived" ? ne(medicines.status, "archived") : undefined;
      const [row] = await db
        .select({ total: sql<number>`count(*)` })
        .from(ownedBy(accountId, where).as("owned"));
      return row?.total ?? 0;
    },
    async insertMedicine(medicine, revisions, firstStock, medicineLimit) {
      const previousRowInserted = sql`changes() = 1`;
      const [result] = await db.batch([
        medicineLimit === undefined
          ? db.insert(medicines).values(medicine)
          : insertWhen(medicines, medicine, hasRoom(medicine.personId, medicineLimit)),
        ...revisions.map((revision) =>
          insertWhen(schedules, scheduleValues(medicine.id, revision), previousRowInserted),
        ),
        ...(firstStock
          ? [
              insertWhen(
                stockMovements,
                { ...firstStock, medicineId: medicine.id, createdAt: medicine.createdAt },
                previousRowInserted,
              ),
            ]
          : []),
      ]);
      if (result.meta.changes === 0) throw new MedicinesError("subscription_required");
    },
    async updateMedicine({ id, createdAt: _createdAt, status: _status, ...values }, changes, at) {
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
          insertWhen(schedules, scheduleValues(id, revision), canEdit),
        ),
        db.update(medicines).set(values).where(current),
      ]);
      if (results.at(-1)?.meta.changes === 0) throw new MedicinesError("medicine_changed");
    },
    async savePause(medicineId, pause, updatedAt) {
      const current = and(eq(medicines.id, medicineId), ne(medicines.status, "archived"));
      const canPause = exists(db.select({ id: medicines.id }).from(medicines).where(current));
      const [, result] = await db.batch([
        insertWhen(pauses, { ...pause, medicineId }, canPause).onConflictDoUpdate({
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
    async insertMovement(medicineId, movement, boxSize, updatedAt, expectedStock) {
      const row = { ...movement, medicineId, createdAt: updatedAt };
      const [result] = await db.batch([
        expectedStock === undefined
          ? db.insert(stockMovements).values(row)
          : insertWhen(stockMovements, row, currentStock(medicineId, expectedStock)),
        db
          .update(medicines)
          .set({ countsStock: true, boxSize, updatedAt })
          .where(and(eq(medicines.id, medicineId), sql`changes() = 1`)),
      ]);
      if (!result.meta.changes) throw new MedicinesError("medicine_changed");
    },
    async refills(accountId, from, until) {
      return db
        .select(refillColumns)
        .from(stockMovements)
        .where(
          and(
            inArray(stockMovements.medicineId, ownedBy(accountId)),
            eq(stockMovements.kind, "refill"),
            gte(stockMovements.occurredAt, from),
            lt(stockMovements.occurredAt, until),
          ),
        )
        .orderBy(asc(stockMovements.occurredAt), asc(stockMovements.sequence));
    },
    async refill(accountId, refillId) {
      const [row] = await db
        .select(refillColumns)
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.id, refillId),
            eq(stockMovements.kind, "refill"),
            inArray(stockMovements.medicineId, ownedBy(accountId)),
          ),
        );
      return row;
    },
    async recentRefills(medicineId, limit) {
      return db
        .select(refillColumns)
        .from(stockMovements)
        .where(and(eq(stockMovements.medicineId, medicineId), eq(stockMovements.kind, "refill")))
        .orderBy(desc(stockMovements.occurredAt), desc(stockMovements.sequence))
        .limit(limit);
    },
    async updateRefill(refill, correction, previous) {
      const { medicineId, quantity, priceCents, currency, occurredAt } = refill;
      const [result] = await db.batch([
        db
          .update(stockMovements)
          .set({ quantity, priceCents, currency, occurredAt })
          .where(currentRefill(refill, previous)),
        ...correctionInsert(medicineId, correction),
      ]);
      if (!result.meta.changes) throw new MedicinesError("medicine_changed");
    },
    async deleteRefill(refill, correction) {
      await db.batch([
        db.delete(stockMovements).where(currentRefill(refill)),
        ...correctionInsert(refill.medicineId, correction),
      ]);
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
    async deleteOwnedBy(accountId) {
      const owned = ownedBy(accountId);
      await db.batch([
        db.delete(doses).where(inArray(doses.medicineId, owned)),
        db.delete(stockMovements).where(inArray(stockMovements.medicineId, owned)),
        db.delete(pauses).where(inArray(pauses.medicineId, owned)),
        db.delete(schedules).where(inArray(schedules.medicineId, owned)),
        db
          .delete(medicines)
          .where(
            inArray(
              medicines.personId,
              db.select({ id: people.id }).from(people).where(eq(people.accountId, accountId)),
            ),
          ),
        db.delete(people).where(eq(people.accountId, accountId)),
      ]);
    },
  };
}
