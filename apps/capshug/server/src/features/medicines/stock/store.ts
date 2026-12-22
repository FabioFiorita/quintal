import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { MedicinesError, type MedicineStore, type StockMovement } from "../domain.ts";
import type { Refill } from "../medicine.pure.ts";
import { insertWhen, ofPerson, ownedBy } from "../statements/store.ts";
import { medicines, refillColumns, stockMovements } from "../tables.ts";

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

export function stockStore(
  db: DrizzleD1Database,
): Pick<
  MedicineStore,
  | "movementMedicine"
  | "insertMovement"
  | "refills"
  | "refill"
  | "recentRefills"
  | "updateRefill"
  | "deleteRefill"
> {
  function correctionInsert(medicineId: string, correction: StockMovement | null) {
    return correction
      ? [
          insertWhen(
            db,
            stockMovements,
            { ...correction, medicineId, createdAt: correction.occurredAt },
            sql`changes() = 1`,
          ),
        ]
      : [];
  }

  return {
    async movementMedicine(movementId) {
      const [row] = await db
        .select({ medicineId: stockMovements.medicineId })
        .from(stockMovements)
        .where(eq(stockMovements.id, movementId));
      return row?.medicineId;
    },
    async insertMovement(medicineId, movement, boxSize, updatedAt, expectedStock) {
      const row = { ...movement, medicineId, createdAt: updatedAt };
      const [result] = await db.batch([
        expectedStock === undefined
          ? db.insert(stockMovements).values(row)
          : insertWhen(db, stockMovements, row, currentStock(medicineId, expectedStock)),
        db
          .update(medicines)
          .set({ countsStock: true, boxSize, updatedAt })
          .where(and(eq(medicines.id, medicineId), sql`changes() = 1`)),
      ]);
      if (!result.meta.changes) throw new MedicinesError("medicine_changed");
    },
    async refills(accountId, from, until, personId) {
      return db
        .select(refillColumns)
        .from(stockMovements)
        .where(
          and(
            inArray(stockMovements.medicineId, ownedBy(db, accountId, ofPerson(personId))),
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
            inArray(stockMovements.medicineId, ownedBy(db, accountId)),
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
  };
}
