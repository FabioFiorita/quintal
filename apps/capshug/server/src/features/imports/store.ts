import type { Badge } from "@capshug/contracts";
import { eq, getTableColumns } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { drizzle } from "drizzle-orm/d1";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { achievements } from "../achievements/tables.ts";
import { boundParametersPerQuery, chunks } from "../../integrations/d1/store.ts";
import { doses } from "../doses/tables.ts";
import { scheduleValues } from "../medicines/store.ts";
import { medicines, pauses, schedules, stockMovements } from "../medicines/tables.ts";
import type { ImportStore } from "./domain.ts";
import { legacyImports } from "./tables.ts";

export function importStore(binding: D1Database): ImportStore<Badge> {
  const db = drizzle(binding);

  async function receipt(accountId: string) {
    const [row] = await db
      .select()
      .from(legacyImports)
      .where(eq(legacyImports.accountId, accountId));
    if (!row) return undefined;
    const { accountId: _accountId, ...stored } = row;
    return stored;
  }

  function inserts<Table extends SQLiteTable>(
    table: Table,
    rows: Table["$inferInsert"][],
  ): BatchItem<"sqlite">[] {
    const columns = Object.keys(getTableColumns(table)).length;
    return chunks(rows, Math.floor(boundParametersPerQuery / columns)).map((values) =>
      db.insert(table).values(values),
    );
  }

  return {
    receipt,
    async saveImport(accountId, imported, importedMedicines, badges) {
      const at = imported.importedAt;
      try {
        await db.batch([
          db.insert(legacyImports).values({ accountId, ...imported }),
          ...inserts(
            medicines,
            importedMedicines.map(({ medicine }) => medicine),
          ),
          ...inserts(
            schedules,
            importedMedicines.flatMap(({ medicine, schedules: revisions }) =>
              revisions.map((revision) => scheduleValues(medicine.id, revision)),
            ),
          ),
          ...inserts(
            pauses,
            importedMedicines.flatMap(({ medicine, pause }) =>
              pause ? [{ ...pause, medicineId: medicine.id }] : [],
            ),
          ),
          ...inserts(
            doses,
            importedMedicines.flatMap(({ doses: records }) =>
              records.map((dose) => ({
                ...dose,
                nextNotifyAt: null,
                createdAt: at,
                updatedAt: at,
              })),
            ),
          ),
          ...inserts(
            stockMovements,
            importedMedicines.flatMap(({ medicine, movements }) =>
              movements.map((movement) => ({
                ...movement,
                medicineId: medicine.id,
                createdAt: at,
              })),
            ),
          ),
          ...chunks(badges, Math.floor(boundParametersPerQuery / 3)).map((part) =>
            db
              .insert(achievements)
              .values(part.map((earned) => ({ accountId, ...earned })))
              .onConflictDoNothing(),
          ),
        ]);
        return "saved";
      } catch (error) {
        if (await receipt(accountId)) return "already_imported";
        throw error;
      }
    },
  };
}
