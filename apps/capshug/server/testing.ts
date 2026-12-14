import type { AppVersionFile } from "@quintal/api/contracts";
import { createLocalServerErrorReporting } from "@quintal/integrations/server/local";
import { limits } from "@capshug/contracts";
import { aiUsageStore, createLocalAiModel, type AiContext } from "@quintal/ai/server";
import { accountStore, type AccountEmail } from "@quintal/auth/server";
import type { Email } from "@quintal/email";
import { testDatabase, testRateLimits } from "@quintal/api/testing";
import { testAccountEmails } from "@quintal/auth/testing";
import { createLocalRevenueCat, subscriptionStore } from "@quintal/subscriptions/server";
import { createApp } from "./src/app.ts";
import { capshugAuth } from "./src/features/accounts/auth.ts";
import { achievementStore } from "./src/features/achievements/store.ts";
import { rhythmStore } from "./src/features/rhythm/store.ts";
import { deleteAccountData } from "./src/features/accounts/delete-account-data.ts";
import { doseStore } from "./src/features/doses/store.ts";
import { importStore } from "./src/features/imports/store.ts";
import { reminderStore } from "./src/features/reminders/store.ts";
import { createLocalCatalog } from "./src/integrations/catalog/local.pure.ts";
import { createLocalPush } from "./src/integrations/push/local.ts";
import { runScheduledJobs, type JobDependencies } from "./src/jobs.ts";
import type { MedicinesDependencies } from "./src/features/medicines/routes/shared.ts";
import { medicineStore } from "./src/features/medicines/store.ts";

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

export async function createTestApp(
  overrides: Partial<Pick<MedicinesDependencies, "now">> & {
    onAccountEmail?: (message: AccountEmail) => void;
    appVersion?: AppVersionFile;
  } = {},
) {
  const database = await testDatabase<D1Database>(import.meta.url);
  const db = database.db;
  try {
    const emails = testAccountEmails(overrides.onAccountEmail);
    const rateLimits = testRateLimits();
    const app = createApp({ appVersion: overrides.appVersion });
    const store = createLocalRevenueCat();
    store.subscribeEveryone = true;
    const medicines = medicineStore(db);
    const doses = doseStore(db);
    const push = createLocalPush();
    const trialEmails: Email[] = [];
    const catalog = createLocalCatalog();
    const reminders = reminderStore(db);
    const auth = capshugAuth({
      database: accountStore(db),
      secret: "a-test-secret-that-is-long-enough-for-better-auth",
      origin: testOrigin,
      sendAccountEmail: emails.send,
      deleteAccountData: deleteAccountData(medicines, store.revenueCat),
      onDevicesSignedOut: (devices) => reminders.removeSignedOutDevices(devices),
    });
    const now = overrides.now ?? (() => new Date().toISOString());
    const ai = createLocalAiModel();
    const aiAllowance: AiContext = {
      model: ai.model,
      usage: aiUsageStore(db),
      monthlyLimit: limits.aiDraftsPerMonth,
      now,
    };
    const errors = createLocalServerErrorReporting(() => {});
    const pending: Promise<unknown>[] = [];
    const flushBackground = () => Promise.all(pending.splice(0));
    const dependencies = {
      waitUntil(work: Promise<unknown>) {
        pending.push(work);
      },
      auth,
      allowAuthAttempt: rateLimits.allowAuthAttempt,
      medicines,
      doses,
      reminders,
      achievements: achievementStore(db),
      rhythm: rhythmStore(db),
      imports: importStore(db),
      push: push.push,
      catalog: catalog.catalog,
      allowSearch: rateLimits.allowSearch,
      now,
      ai: aiAllowance,
      accountId: auth.accountId,
      allowChange: rateLimits.allowChange,
      subscriptions: subscriptionStore(db),
      revenueCatWebhookSecret: "test-webhook-secret",
      revenueCat: store.revenueCat,
      reporting: errors.reporting,
    };
    return {
      app,
      db,
      errorReports: errors.read,
      flushBackground,
      fetchWith: (
        changes: Partial<typeof dependencies>,
        input: RequestInfo | URL,
        init?: RequestInit,
      ) => app.request(input, init, { ...dependencies, ...changes }),
      store,
      push,
      catalog,
      ai,
      limitAiTo(monthlyLimit: number) {
        aiAllowance.monthlyLimit = monthlyLimit;
      },
      achievements: dependencies.achievements,
      rhythm: dependencies.rhythm,
      imports: dependencies.imports,
      blocked: rateLimits.blocked,
      lastEmail: emails.last,
      trialEmails,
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
          | "doses"
          | "ai_usage"
          | "subscriptions"
          | "devices"
          | "deliveries"
          | "alarm_coverage"
          | "achievements"
          | "rhythm_chapters"
          | "rhythm_chapter_sentences"
          | "rhythm_months"
          | "rhythm_month_sentences"
          | "legacy_imports",
      ) {
        return database.rowsIn(table);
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
        at = dependencies.now(),
        binding: D1Database = db,
        instead: Partial<Pick<JobDependencies, "push" | "reporting">> = {},
      ) {
        await runScheduledJobs(
          {
            db: binding,
            push: push.push,
            revenueCat: store.revenueCat,
            sendEmail: async (email) => void trialEmails.push(email),
            reporting: errors.reporting,
            ...instead,
          },
          at,
        );
      },
      async jobQueryPlans(at = dependencies.now()) {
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
        await flushBackground();
        emails.clear();
        trialEmails.length = 0;
        rateLimits.reset();
        ai.reset();
        push.reset();
        catalog.reset();
        store.reset();
        store.subscribeEveryone = true;
        aiAllowance.monthlyLimit = limits.aiDraftsPerMonth;
        await database.clear();
      },
      fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
        app.request(input, init, dependencies),
      async queryPlansOf(input: RequestInfo | URL, init?: RequestInit) {
        const recording = recordStatements(db);
        const response = await app.request(input, init, {
          ...dependencies,
          medicines: medicineStore(recording.db),
          doses: doseStore(recording.db),
        });
        return { response, plans: await recording.plans() };
      },
      async dispose() {
        await flushBackground();
        await database.dispose();
      },
    };
  } catch (error) {
    await database.dispose();
    throw error;
  }
}
