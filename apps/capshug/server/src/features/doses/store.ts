import { and, asc, desc, eq, gt, gte, inArray, lt, lte, ne, or, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle } from "drizzle-orm/d1";
import { legacyImports } from "../imports/tables.ts";
import { medicines, pauses, people, schedules, stockMovements } from "../medicines/tables.ts";
import { nextNotifyAfterUndo } from "../reminders/notices.pure.ts";
import type { DoseStore } from "./domain.ts";
import type { DoseRecord, PlannedDose } from "./plan.pure.ts";
import { doses } from "./tables.ts";

export const doseColumns = {
  id: doses.id,
  medicineId: doses.medicineId,
  scheduleId: doses.scheduleId,
  seriesId: doses.seriesId,
  label: schedules.label,
  localDue: doses.localDue,
  dueAt: doses.dueAt,
  amount: doses.amount,
  status: doses.status,
  takenAt: doses.takenAt,
  source: doses.source,
  missedAfter: doses.missedAfter,
  snoozedUntil: doses.snoozedUntil,
  version: doses.version,
};

export function doseRecordOf(row: DoseRecord): DoseRecord {
  return { ...row, label: row.label ?? null };
}

export const boundParametersPerQuery = 100;

export function chunks<Item>(items: Item[], size: number) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}

export function doseStore(binding: D1Database): DoseStore {
  const db = drizzle(binding);

  function ownedBy(accountId: string) {
    return db
      .select({ id: medicines.id })
      .from(medicines)
      .innerJoin(people, eq(people.id, medicines.personId))
      .where(eq(people.accountId, accountId));
  }

  const movementFor = (doseId: string, movementId: string, quantity: number, version: number) =>
    db
      .insert(stockMovements)
      .select(
        db
          .select({
            sequence: sql`null`.as("sequence"),
            id: sql`${movementId}`.as("id"),
            medicineId: doses.medicineId,
            kind: sql`'dose'`.as("kind"),
            quantity: sql`-min(${-quantity}, max(0, coalesce((
              select round(sum(${stockMovements.quantity}), 3) from ${stockMovements}
              where ${stockMovements.medicineId} = ${doses.medicineId}
            ), 0)))`.as("quantity"),
            doseId: doses.id,
            priceCents: sql`null`.as("price_cents"),
            currency: sql`null`.as("currency"),
            occurredAt: doses.takenAt,
            createdAt: doses.updatedAt,
          })
          .from(doses)
          .where(and(eq(doses.id, doseId), eq(doses.status, "taken"), eq(doses.version, version))),
      )
      .onConflictDoNothing();

  const plannedRow = (medicineId: string, planned: PlannedDose, now: string) => ({
    id: crypto.randomUUID(),
    medicineId,
    scheduleId: planned.scheduleId,
    seriesId: planned.seriesId,
    localDue: planned.localDue,
    dueAt: planned.dueAt,
    amount: planned.amount,
    status: "pending" as const,
    source: "schedule" as const,
    missedAfter: planned.missedAfter,
    nextNotifyAt: planned.dueAt >= now ? planned.dueAt : null,
    version: 1,
    createdAt: now,
    updatedAt: now,
  });

  return {
    async applyPlan(changes, now) {
      const removed = changes.flatMap(({ remove }) => remove);
      const rows = changes.flatMap(({ medicineId, insert }) =>
        insert.map((planned) => plannedRow(medicineId, planned, now)),
      );
      const columns = Object.keys(rows[0] ?? {}).length || 1;
      const statements: BatchItem<"sqlite">[] = [
        ...chunks(removed, boundParametersPerQuery - 1).map((ids) =>
          db.delete(doses).where(and(inArray(doses.id, ids), eq(doses.status, "pending"))),
        ),
        ...chunks(rows, Math.floor(boundParametersPerQuery / columns)).map((values) =>
          db.insert(doses).values(values).onConflictDoNothing(),
        ),
      ];
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
    },
    async moveToday(medicineId, { move, insert, remove }, now) {
      const open = inArray(doses.status, ["pending", "missed"]);
      const statements: BatchItem<"sqlite">[] = [
        ...remove.map((id) => db.delete(doses).where(and(eq(doses.id, id), open))),
        ...move.map(({ dose }) =>
          db
            .update(doses)
            .set({ localDue: `moving:${dose.id}`, version: dose.version + 1 })
            .where(and(eq(doses.id, dose.id), eq(doses.version, dose.version), open)),
        ),
        ...move.map(({ dose, to }) =>
          db
            .update(doses)
            .set({
              scheduleId: to.scheduleId,
              localDue: to.localDue,
              dueAt: to.dueAt,
              amount: to.amount,
              missedAfter: to.missedAfter,
              status: "pending",
              ...(to.dueAt === dose.dueAt
                ? {}
                : { nextNotifyAt: nextNotifyAfterUndo(to.dueAt, now), snoozedUntil: null }),
              updatedAt: now,
            })
            .where(and(eq(doses.id, dose.id), eq(doses.localDue, `moving:${dose.id}`))),
        ),
        ...insert.map((planned) =>
          db
            .insert(doses)
            .values({
              ...plannedRow(medicineId, planned, now),
              nextNotifyAt: nextNotifyAfterUndo(planned.dueAt, now),
            })
            .onConflictDoNothing(),
        ),
      ];
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
    },
    async dosesById(accountId, ids) {
      const found = await Promise.all(
        chunks(ids, boundParametersPerQuery - 1).map((part) =>
          db
            .select(doseColumns)
            .from(doses)
            .leftJoin(schedules, eq(schedules.id, doses.scheduleId))
            .where(and(inArray(doses.id, part), inArray(doses.medicineId, ownedBy(accountId))))
            .orderBy(asc(doses.dueAt), asc(doses.sequence)),
        ),
      );
      return found.flat().map(doseRecordOf);
    },
    async dosesDue(accountId, from, until) {
      const rows = await db
        .select(doseColumns)
        .from(doses)
        .leftJoin(schedules, eq(schedules.id, doses.scheduleId))
        .where(
          and(
            inArray(doses.medicineId, ownedBy(accountId)),
            gte(doses.dueAt, from),
            lt(doses.dueAt, until),
          ),
        )
        .orderBy(asc(doses.dueAt), asc(doses.sequence));
      return rows.map(doseRecordOf);
    },
    async historyImportedAt(accountId) {
      const [row] = await db
        .select({ importedAt: legacyImports.importedAt })
        .from(legacyImports)
        .where(and(eq(legacyImports.accountId, accountId), gt(legacyImports.dosesCount, 0)));
      return row?.importedAt;
    },
    async recentDoses(medicineId, now, limit) {
      const rows = await db
        .select(doseColumns)
        .from(doses)
        .leftJoin(schedules, eq(schedules.id, doses.scheduleId))
        .where(
          and(
            eq(doses.medicineId, medicineId),
            or(ne(doses.status, "pending"), lte(doses.missedAfter, now)),
          ),
        )
        .orderBy(desc(doses.dueAt), desc(doses.sequence))
        .limit(limit);
      return rows.map(doseRecordOf);
    },
    async endedPauses(medicineId, now, limit) {
      return db
        .select({ startsAt: pauses.startsAt, endsAt: sql<string>`${pauses.endsAt}` })
        .from(pauses)
        .where(and(eq(pauses.medicineId, medicineId), lte(pauses.endsAt, now)))
        .orderBy(desc(pauses.startsAt), desc(pauses.sequence))
        .limit(limit);
    },
    async movementOf(doseId) {
      const [row] = await db
        .select({ quantity: stockMovements.quantity })
        .from(stockMovements)
        .where(eq(stockMovements.doseId, doseId));
      return row?.quantity;
    },
    async doseAccount(doseId) {
      const [row] = await db
        .select({ accountId: people.accountId })
        .from(doses)
        .innerJoin(medicines, eq(medicines.id, doses.medicineId))
        .innerJoin(people, eq(people.id, medicines.personId))
        .where(eq(doses.id, doseId));
      return row?.accountId;
    },
    async resolve(writes, now) {
      const recordings = new Map<number, string>();
      const statements: BatchItem<"sqlite">[] = [];
      for (const write of writes) {
        if (write.kind === "take" || write.kind === "skip")
          recordings.set(statements.length, write.dose.id);
        statements.push(...statementsFor(write));
      }
      const [first, ...rest] = statements;
      if (!first) return [];
      const results = await db.batch([first, ...rest]);
      return [...recordings].flatMap(([index, id]) => (results[index]?.meta.changes ? [id] : []));

      function statementsFor(write: (typeof writes)[number]): BatchItem<"sqlite">[] {
        const { dose } = write;
        const current = and(eq(doses.id, dose.id), eq(doses.version, dose.version));
        switch (write.kind) {
          case "take":
            return [
              db
                .update(doses)
                .set({
                  status: "taken",
                  takenAt: write.takenAt,
                  nextNotifyAt: null,
                  snoozedUntil: null,
                  version: dose.version + 1,
                  updatedAt: now,
                })
                .where(and(current, inArray(doses.status, ["pending", "missed"]))),
              movementFor(dose.id, write.movementId, write.quantity, dose.version + 1),
            ];
          case "skip":
            return [
              db
                .update(doses)
                .set({
                  status: "skipped",
                  nextNotifyAt: null,
                  snoozedUntil: null,
                  version: dose.version + 1,
                  updatedAt: now,
                })
                .where(and(current, inArray(doses.status, ["pending", "missed"]))),
            ];
          case "snooze":
            return [
              db
                .update(doses)
                .set({ snoozedUntil: write.until, nextNotifyAt: write.until, updatedAt: now })
                .where(and(current, inArray(doses.status, ["pending", "missed"]))),
            ];
          case "undo":
            return [
              db
                .update(doses)
                .set({
                  status: "pending",
                  takenAt: null,
                  nextNotifyAt: write.nextNotifyAt,
                  version: dose.version + 1,
                  updatedAt: now,
                })
                .where(and(current, inArray(doses.status, ["taken", "skipped"]))),
              db.delete(stockMovements).where(
                and(
                  eq(stockMovements.doseId, dose.id),
                  inArray(
                    stockMovements.doseId,
                    db
                      .select({ id: doses.id })
                      .from(doses)
                      .where(and(eq(doses.id, dose.id), eq(doses.status, "pending"))),
                  ),
                ),
              ),
            ];
          case "remove":
            return [
              db
                .delete(stockMovements)
                .where(
                  and(
                    eq(stockMovements.doseId, dose.id),
                    inArray(
                      stockMovements.doseId,
                      db.select({ id: doses.id }).from(doses).where(current),
                    ),
                  ),
                ),
              db.delete(doses).where(current),
            ];
          case "edit": {
            const version = dose.version + 1;
            const settled = write.status !== "pending";
            const edited = and(
              eq(stockMovements.doseId, dose.id),
              inArray(
                stockMovements.doseId,
                db
                  .select({ id: doses.id })
                  .from(doses)
                  .where(and(eq(doses.id, dose.id), eq(doses.version, version))),
              ),
            );
            return [
              db
                .update(doses)
                .set({
                  status: write.status,
                  takenAt: write.takenAt,
                  amount: write.amount,
                  dueAt: write.dueAt,
                  localDue: write.localDue,
                  ...(settled ? { nextNotifyAt: null, snoozedUntil: null } : {}),
                  version,
                  updatedAt: now,
                })
                .where(current),
              write.takenAt === null
                ? db.delete(stockMovements).where(edited)
                : db
                    .update(stockMovements)
                    .set({ quantity: write.quantity, occurredAt: write.takenAt })
                    .where(edited),
              ...(write.takenAt === null
                ? []
                : [movementFor(dose.id, write.movementId, write.quantity, version)]),
            ];
          }
        }
      }
    },
    async insertAsNeeded(dose, movementId, quantity, now) {
      await db.batch([
        db
          .insert(doses)
          .values({
            id: dose.id,
            medicineId: dose.medicineId,
            scheduleId: null,
            seriesId: null,
            localDue: dose.localDue,
            dueAt: dose.dueAt,
            amount: dose.amount,
            status: "taken",
            takenAt: dose.takenAt,
            source: "as_needed",
            missedAfter: null,
            nextNotifyAt: null,
            snoozedUntil: null,
            version: 1,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoNothing(),
        movementFor(dose.id, movementId, quantity, 1),
      ]);
    },
    async recordMissed(now, scope) {
      const due = and(eq(doses.status, "pending"), lte(doses.missedAfter, now));
      await db
        .update(doses)
        .set({ status: "missed", nextNotifyAt: null, updatedAt: now })
        .where(
          "accountId" in scope
            ? and(due, inArray(doses.medicineId, ownedBy(scope.accountId)))
            : inArray(
                doses.sequence,
                db
                  .select({ sequence: doses.sequence })
                  .from(doses)
                  .where(due)
                  .orderBy(asc(doses.missedAfter))
                  .limit(scope.limit),
              ),
        );
    },
  };
}
