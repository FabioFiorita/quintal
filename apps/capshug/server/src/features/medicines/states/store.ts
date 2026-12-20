import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { doseColumns, doseRecordOf } from "../../doses/store.ts";
import { doses } from "../../doses/tables.ts";
import type { MedicineRecord, MedicineState, ScheduleRevision } from "../domain.ts";
import { ownedBy } from "../statements/store.ts";
import {
  medicineColumns,
  medicines,
  pauses,
  people,
  schedules,
  stockMovements,
} from "../tables.ts";

type ScheduleRow = typeof schedules.$inferSelect;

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

export async function loadStates(
  db: DrizzleD1Database,
  accountId: string,
  dosesSince: string,
  medicineId?: string,
): Promise<MedicineState[]> {
  const byId = medicineId ? eq(medicines.id, medicineId) : undefined;
  const mine = and(eq(people.accountId, accountId), byId);
  const owned = ownedBy(db, accountId, byId);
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
