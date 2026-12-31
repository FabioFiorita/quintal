import type { PushData } from "@capshug/contracts";
import { testDatabase } from "@quintal/api/testing";
import { testServer, type TestServerOverrides } from "@quintal/server/testing";
import { createApp } from "./src/app.ts";
import { deleteAccountData } from "./src/features/accounts/delete-account-data.ts";
import { doseStore } from "./src/features/medicines/doses/store.ts";
import { medicineStore } from "./src/features/medicines/store.ts";
import { createLocalCatalog } from "./src/integrations/catalog/local.pure.ts";
import { createLocalPush } from "@quintal/integrations/server/push/local";
import { capshugJobs } from "./src/jobs.ts";
import { capshug } from "./src/product.ts";
import { capshugStores } from "./src/stores.ts";

export const testOrigin = "http://capshug.test";

export function recordStatements(db: D1Database) {
  const statements: { sql: string; params: unknown[] }[] = [];
  const real = new WeakMap<D1PreparedStatement, D1PreparedStatement>();
  const recorded = (
    statement: D1PreparedStatement,
    seen: { sql: string; params: unknown[] },
  ): D1PreparedStatement => {
    const wrapped = new Proxy(statement, {
      get(target, key) {
        if (key === "bind") {
          return (...params: unknown[]) => {
            seen.params = params;
            return recorded(target.bind(...params), seen);
          };
        }
        const value: unknown = Reflect.get(target, key, target);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
    real.set(wrapped, statement);
    return wrapped;
  };
  const recording = new Proxy(db, {
    get(target, key) {
      if (key === "prepare") {
        return (query: string) => {
          const seen = { sql: query, params: [] as unknown[] };
          statements.push(seen);
          return recorded(target.prepare(query), seen);
        };
      }
      if (key === "batch") {
        return (batch: D1PreparedStatement[]) =>
          target.batch(batch.map((statement) => real.get(statement) ?? statement));
      }
      return Reflect.get(target, key, target);
    },
  });
  return {
    db: recording,
    statements,
    writes() {
      return statements.filter(({ sql }) => /^\s*(?:insert|update|delete)\b/i.test(sql));
    },
    plans() {
      return Promise.all(
        statements.map(async ({ sql, params }) => {
          const { results } = await db
            .prepare(`EXPLAIN QUERY PLAN ${sql}`)
            .bind(...params)
            .all<{ detail: string }>();
          return { sql, plan: results.map(({ detail }) => detail) };
        }),
      );
    },
  };
}

export async function createTestApp({
  origin = testOrigin,
  ...overrides
}: TestServerOverrides = {}) {
  const database = await testDatabase<D1Database>(import.meta.url);
  const { db } = database;
  const push = createLocalPush<PushData>();
  const catalog = createLocalCatalog();
  const stores = capshugStores(db);
  let monthlyLimit = capshug.aiRequestsPerMonth;
  const server = testServer(capshug, {
    database,
    origin,
    overrides,
    createApp,
    aiRequestsPerMonth: () => monthlyLimit,
    dependencies: ({ revenueCat, rateLimits }) => ({
      ...stores,
      deleteAccountData: deleteAccountData(stores.medicines, revenueCat),
      onDevicesSignedOut: (devices) => stores.reminders.removeSignedOutDevices(devices),
      push: push.push,
      catalog: catalog.catalog,
      allowSearch: rateLimits.allowSearch,
    }),
  });
  return {
    ...server,
    achievements: stores.achievements,
    push,
    catalog,
    limitAiTo(limit: number) {
      monthlyLimit = limit;
    },
    async forgetSubscription(accountId: string) {
      await db.prepare("DELETE FROM subscriptions WHERE account_id = ?").bind(accountId).run();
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
    async runJob(
      at = server.services.now(),
      binding = db,
      instead: Partial<Pick<Parameters<typeof capshugJobs>[0], "push" | "reporting">> = {},
    ) {
      const services = { ...server.services, now: () => at, ...instead, db: binding };
      await server.runJobs(capshugJobs({ push: push.push, ...services }), services);
    },
    async jobQueryPlans(at = server.services.now()) {
      const recording = recordStatements(db);
      await this.runJob(at, recording.db);
      return recording.plans();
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
    async movementRows(medicineId: string) {
      const { results } = await db
        .prepare(
          "SELECT id, kind, dose_id AS doseId, quantity, occurred_at AS occurredAt FROM stock_movements WHERE medicine_id = ? ORDER BY sequence",
        )
        .bind(medicineId)
        .all<{
          id: string;
          kind: string;
          doseId: string | null;
          quantity: number;
          occurredAt: string;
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
      await server.reset();
      push.reset();
      catalog.reset();
      monthlyLimit = capshug.aiRequestsPerMonth;
    },
    async queryPlansOf(input: RequestInfo | URL, init?: RequestInit) {
      const recording = recordStatements(db);
      const response = await server.fetchWith(
        { medicines: medicineStore(recording.db), doses: doseStore(recording.db) },
        input,
        init,
      );
      return { response, plans: await recording.plans() };
    },
  };
}
