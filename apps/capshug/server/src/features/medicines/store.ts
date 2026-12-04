import { and, asc, desc, eq, gt, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type {
  MedicineRecord,
  MedicineState,
  MedicineStore,
  Pause,
  ScheduleRevision,
} from "./domain.ts";
import { medicines, pauses, people, schedules, stockMovements } from "./tables.ts";

type ScheduleRow = typeof schedules.$inferSelect;
type ScheduleValues = typeof schedules.$inferInsert;

function revisionOf(row: ScheduleRow): ScheduleRevision {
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

function scheduleValues(medicineId: string, revision: ScheduleRevision): ScheduleValues {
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

const medicineColumns = {
  id: medicines.id,
  personId: medicines.personId,
  name: medicines.name,
  activeIngredient: medicines.activeIngredient,
  strength: medicines.strength,
  form: medicines.form,
  unit: medicines.unit,
  color: medicines.color,
  notes: medicines.notes,
  status: medicines.status,
  alert: medicines.alert,
  lowStockDays: medicines.lowStockDays,
  countsStock: medicines.countsStock,
  courseEndsAt: medicines.courseEndsAt,
  courseEndsAtStock: medicines.courseEndsAtStock,
  catalogCode: medicines.catalogCode,
  createdVia: medicines.createdVia,
  version: medicines.version,
  createdAt: medicines.createdAt,
  updatedAt: medicines.updatedAt,
};

export function medicineStore(binding: D1Database): MedicineStore {
  const db = drizzle(binding);

  function ownedBy(accountId: string) {
    return db
      .select({ id: medicines.id })
      .from(medicines)
      .innerJoin(people, eq(people.id, medicines.personId))
      .where(eq(people.accountId, accountId));
  }

  async function load(accountId: string, medicineId?: string): Promise<MedicineState[]> {
    const mine = medicineId
      ? and(eq(people.accountId, accountId), eq(medicines.id, medicineId))
      : eq(people.accountId, accountId);
    const owned = db
      .select({ id: medicines.id })
      .from(medicines)
      .innerJoin(people, eq(people.id, medicines.personId))
      .where(mine);
    const [rows, current, totals, pauseRows] = await db.batch([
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
        .select()
        .from(pauses)
        .where(inArray(pauses.medicineId, owned))
        .orderBy(desc(pauses.startsAt), desc(pauses.sequence)),
    ]);
    return rows.map(({ timeZone, ...medicine }) => {
      const latest = pauseRows.find((pause) => pause.medicineId === medicine.id);
      return {
        medicine: medicine satisfies MedicineRecord,
        timeZone,
        schedules: current.filter((row) => row.medicineId === medicine.id).map(revisionOf),
        stockTotal: totals.find((total) => total.medicineId === medicine.id)?.total ?? 0,
        latestPause: latest
          ? ({ id: latest.id, startsAt: latest.startsAt, endsAt: latest.endsAt } satisfies Pause)
          : null,
      };
    });
  }

  function endOpenPauses(medicineId: string, at: string) {
    return db
      .update(pauses)
      .set({ endsAt: at })
      .where(
        and(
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
    async insertSelfPerson(person, createdAt) {
      await db
        .insert(people)
        .values({ ...person, name: "", isSelf: true, createdAt, updatedAt: createdAt })
        .onConflictDoNothing();
    },
    medicines: (accountId) => load(accountId),
    async medicine(accountId, medicineId) {
      const [state] = await load(accountId, medicineId);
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
    async countMedicines(accountId) {
      const [row] = await db
        .select({ total: sql<number>`count(*)` })
        .from(ownedBy(accountId).as("owned"));
      return row?.total ?? 0;
    },
    async insertMedicine(medicine, revisions, firstStock) {
      await db.batch([
        db.insert(medicines).values(medicine),
        ...revisions.map((revision) =>
          db.insert(schedules).values(scheduleValues(medicine.id, revision)),
        ),
        ...(firstStock
          ? [
              db
                .insert(stockMovements)
                .values({ ...firstStock, medicineId: medicine.id, createdAt: medicine.createdAt }),
            ]
          : []),
      ]);
    },
    async updateMedicine({ id, createdAt: _createdAt, ...values }, changes, at) {
      await db.batch([
        db.update(medicines).set(values).where(eq(medicines.id, id)),
        db
          .update(schedules)
          .set({ effectiveUntil: at })
          .where(and(eq(schedules.medicineId, id), inArray(schedules.id, changes.ended))),
        ...changes.relabeled.map(({ id: revisionId, label }) =>
          db.update(schedules).set({ label }).where(eq(schedules.id, revisionId)),
        ),
        ...changes.started.map((revision) =>
          db.insert(schedules).values(scheduleValues(id, revision)),
        ),
      ]);
    },
    async savePause(medicineId, pause, updatedAt) {
      await db.batch([
        db
          .insert(pauses)
          .values({ ...pause, medicineId })
          .onConflictDoUpdate({ target: pauses.id, set: { endsAt: pause.endsAt } }),
        db
          .update(medicines)
          .set({ status: "paused", updatedAt })
          .where(eq(medicines.id, medicineId)),
      ]);
    },
    async changeStatus(medicineId, status, updatedAt, endPauseAt) {
      await db.batch([
        db.update(medicines).set({ status, updatedAt }).where(eq(medicines.id, medicineId)),
        ...(endPauseAt === null ? [] : [endOpenPauses(medicineId, endPauseAt)]),
      ]);
    },
    async setCourseEnd(medicineId, end, updatedAt) {
      await db
        .update(medicines)
        .set({ ...end, updatedAt })
        .where(eq(medicines.id, medicineId));
    },
    async insertMovement(medicineId, movement, updatedAt) {
      await db.batch([
        db.insert(stockMovements).values({ ...movement, medicineId, createdAt: updatedAt }),
        db
          .update(medicines)
          .set({ countsStock: true, updatedAt })
          .where(eq(medicines.id, medicineId)),
      ]);
    },
    async deleteMedicine(medicineId) {
      await db.batch([
        db.delete(stockMovements).where(eq(stockMovements.medicineId, medicineId)),
        db.delete(pauses).where(eq(pauses.medicineId, medicineId)),
        db.delete(schedules).where(eq(schedules.medicineId, medicineId)),
        db.delete(medicines).where(eq(medicines.id, medicineId)),
      ]);
    },
    async deleteOwnedBy(accountId) {
      const owned = ownedBy(accountId);
      await db.batch([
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
