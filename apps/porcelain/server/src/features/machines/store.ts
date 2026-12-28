import { and, asc, eq, getTableColumns } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { MachineStore } from "./domain.ts";
import { machines } from "./tables.ts";

export function machineStore(binding: D1Database): MachineStore {
  const db = drizzle(binding);
  const { accountId: _accountId, ...shown } = getTableColumns(machines);
  return {
    list: async (accountId) =>
      db
        .select(shown)
        .from(machines)
        .where(eq(machines.accountId, accountId))
        .orderBy(asc(machines.name)),
    async save(accountId, machine) {
      await db
        .insert(machines)
        .values({ accountId, ...machine })
        .onConflictDoUpdate({ target: [machines.accountId, machines.id], set: machine });
    },
    async remove(accountId, machineId) {
      await db
        .delete(machines)
        .where(and(eq(machines.accountId, accountId), eq(machines.id, machineId)));
    },
  };
}
