import { fileURLToPath, URL as NodeURL } from "node:url";
import { accountStore, type AccountEmail } from "@quintal/auth/server";
import { getPlatformProxy } from "wrangler";
import { readMigrations } from "../../../tooling/migrations/read.ts";
import { createApp } from "./src/app.ts";
import { capshugAuth } from "./src/features/accounts/auth.ts";
import { recordMissedDoses } from "./src/features/doses/domain.ts";
import { doseStore } from "./src/features/doses/store.ts";
import type { MedicinesDependencies } from "./src/features/medicines/routes/shared.ts";
import { medicineStore } from "./src/features/medicines/store.ts";

export const testOrigin = "http://capshug.test";

export async function createTestApp(overrides: Partial<Pick<MedicinesDependencies, "now">> = {}) {
  const platform = await getPlatformProxy<Env>({
    configPath: fileURLToPath(new NodeURL("./wrangler.jsonc", import.meta.url)),
    persist: false,
    remoteBindings: false,
  });
  const db = platform.env.DB;
  try {
    for (const migration of await readMigrations(new NodeURL("./migrations/", import.meta.url))) {
      const statements = migration.split("--> statement-breakpoint").filter((sql) => sql.trim());
      await db.batch(statements.map((sql) => db.prepare(sql)));
    }

    const sent: AccountEmail[] = [];
    const blocked = { authAttempts: false, changes: false };
    const app = createApp();
    const medicines = medicineStore(db);
    const doses = doseStore(db);
    const auth = capshugAuth({
      database: accountStore(db),
      secret: "a-test-secret-that-is-long-enough-for-better-auth",
      origin: testOrigin,
      sendAccountEmail: async (message) => {
        sent.push(message);
      },
      deleteAccountData: (accountId) => medicines.deleteOwnedBy(accountId),
    });
    const dependencies = {
      auth,
      allowAuthAttempt: async () => !blocked.authAttempts,
      medicines,
      doses,
      now: overrides.now ?? (() => new Date().toISOString()),
      accountId: auth.accountId,
      allowChange: async () => !blocked.changes,
    };
    return {
      app,
      blocked,
      lastEmail(email: string, kind: AccountEmail["kind"]) {
        return sent.findLast((message) => message.email === email && message.kind === kind);
      },
      async rowsIn(
        table:
          | "user"
          | "session"
          | "account"
          | "two_factor"
          | "people"
          | "medicines"
          | "schedules"
          | "pauses"
          | "stock_movements"
          | "doses",
      ) {
        const row = await db
          .prepare(`SELECT count(*) AS rows FROM "${table}"`)
          .first<{ rows: number }>();
        return row?.rows ?? 0;
      },
      async people() {
        const { results } = await db
          .prepare("SELECT is_self AS isSelf, time_zone AS timeZone FROM people ORDER BY sequence")
          .all<{ isSelf: number; timeZone: string }>();
        return results.map(({ isSelf, timeZone }) => ({ isSelf: isSelf === 1, timeZone }));
      },
      async stockRecord(medicineId: string) {
        const { results } = await db
          .prepare(
            "SELECT kind, quantity, price_cents AS priceCents, currency FROM stock_movements WHERE medicine_id = ? ORDER BY sequence",
          )
          .bind(medicineId)
          .all<{
            kind: string;
            quantity: number;
            priceCents: number | null;
            currency: string | null;
          }>();
        return results;
      },
      async scheduleRevisions(medicineId: string) {
        const { results } = await db
          .prepare(
            "SELECT series_id AS seriesId, times, label, effective_until AS effectiveUntil FROM schedules WHERE medicine_id = ? ORDER BY sequence",
          )
          .bind(medicineId)
          .all<{
            seriesId: string;
            times: string;
            label: string | null;
            effectiveUntil: string | null;
          }>();
        return results.map((row) => ({ ...row, times: JSON.parse(row.times) as unknown }));
      },
      async recordMissedDoses() {
        await recordMissedDoses(doses, dependencies.now());
      },
      async doseRows(medicineId: string) {
        const { results } = await db
          .prepare(
            "SELECT id, local_due AS localDue, due_at AS dueAt, amount, status, taken_at AS takenAt, next_notify_at AS nextNotifyAt FROM doses WHERE medicine_id = ? ORDER BY due_at, sequence",
          )
          .bind(medicineId)
          .all<{
            id: string;
            localDue: string;
            dueAt: string;
            amount: number;
            status: string;
            takenAt: string | null;
            nextNotifyAt: string | null;
          }>();
        return results;
      },
      async doseMovements(medicineId: string) {
        const { results } = await db
          .prepare(
            "SELECT dose_id AS doseId, quantity FROM stock_movements WHERE medicine_id = ? AND kind = 'dose' ORDER BY sequence",
          )
          .bind(medicineId)
          .all<{ doseId: string; quantity: number }>();
        return results;
      },
      async reset() {
        sent.length = 0;
        blocked.authAttempts = false;
        blocked.changes = false;
        const { results } = await db
          .prepare("PRAGMA table_list")
          .all<{ schema: string; name: string; type: string }>();
        const deletes = results
          .filter(
            ({ schema, name, type }) =>
              schema === "main" &&
              (type === "table" || type === "virtual") &&
              !/^(?:sqlite_|_cf_|d1_migrations$)/i.test(name),
          )
          .map(({ name }) => db.prepare(`DELETE FROM "${name.replaceAll('"', '""')}"`));
        if (deletes.length > 0) {
          await db.batch([db.prepare("PRAGMA defer_foreign_keys = ON"), ...deletes]);
        }
      },
      fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
        app.request(input, init, dependencies),
      dispose: platform.dispose,
    };
  } catch (error) {
    await platform.dispose();
    throw error;
  }
}
