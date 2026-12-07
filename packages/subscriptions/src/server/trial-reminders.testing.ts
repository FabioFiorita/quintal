import type { Email } from "@quintal/email";
import { beforeEach, describe, expect, test } from "vitest";
import type { Store } from "../contracts/codes.pure.ts";
import { createLocalRevenueCat } from "./local.ts";
import { getSubscriptionRoute } from "./routes/get-subscription.ts";
import { subscriptionStore, trialReminderStore } from "./store.ts";
import {
  remindTrialsEnding,
  TrialRemindersError,
  type TrialEnding,
  type TrialEndingEmail,
} from "./trial-reminders.ts";

export interface TrialRemindersSetup {
  db: Parameters<typeof subscriptionStore>[0];
  email: TrialEndingEmail;
  step: number;
  clear: () => Promise<void>;
}

const hour = 60 * 60 * 1000;
const iso = (time: number) => new Date(time).toISOString();
const start = Date.parse("2026-12-08T09:17:00.000Z");

export function testTrialReminders(name: string, setup: () => TrialRemindersSetup) {
  describe(name, () => {
    const revenueCat = createLocalRevenueCat();
    const sent: Email[] = [];
    const outage = { email: false };
    let lookups = 0;
    let context: TrialRemindersSetup;

    beforeEach(async () => {
      context = setup();
      await context.clear();
      revenueCat.reset();
      sent.length = 0;
      outage.email = false;
      lookups = 0;
    });

    const countedRevenueCat = {
      ...revenueCat.revenueCat,
      subscriptions: (accountId: string) => {
        lookups += 1;
        return revenueCat.revenueCat.subscriptions(accountId);
      },
    };

    async function send(email: Email) {
      if (outage.email) throw new Error("Resend refused the email with HTTP 500.");
      sent.push(email);
    }

    function run(now: number) {
      return remindTrialsEnding({
        store: trialReminderStore(context.db),
        revenueCat: countedRevenueCat,
        send,
        email: context.email,
        now: iso(now),
      });
    }

    async function account(
      id: string,
      endsAt: number,
      options: {
        store?: Store;
        trialing?: boolean;
        locale?: "en" | "pt-BR";
        timeZone?: string | null;
        storedEndsAt?: number;
      } = {},
    ) {
      const created = start - 5 * 24 * hour;
      await context.db
        .prepare(
          'INSERT OR IGNORE INTO "user" (id, name, email, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        )
        .bind(id, id, `${id}@example.com`, created, created)
        .run();
      revenueCat.subscribe(id, iso(endsAt), options.store ?? "app_store", options.trialing ?? true);
      const subscriptions = subscriptionStore(context.db);
      await subscriptions.save(id, {
        active: true,
        expiresAt: iso(options.storedEndsAt ?? endsAt),
        checkedAt: iso(start),
      });
      await subscriptions.rememberReader(id, {
        locale: options.locale ?? "en",
        timeZone: options.timeZone === undefined ? "America/Sao_Paulo" : options.timeZone,
      });
    }

    function expectedEmail(id: string, trial: Omit<TrialEnding, "cancelBy">) {
      return {
        to: `${id}@example.com`,
        onceKey: `trial-ending/${id}/${trial.endsAt}`,
        ...context.email.write({
          ...trial,
          cancelBy: iso(Date.parse(trial.endsAt) - 24 * hour),
        }),
      };
    }

    test("a free week ending in two days gets one email, in the account's language and time zone", async () => {
      const endsAt = start + 47 * hour + 30 * 60 * 1000;
      await account("ana", endsAt, { locale: "pt-BR", timeZone: "America/Sao_Paulo" });
      await account("ben", endsAt, { locale: "en", timeZone: null });
      expect(await run(start)).toEqual({ sent: 2, notATrial: 0, later: 0, failed: 0 });
      expect(sent).toEqual([
        expectedEmail("ana", {
          locale: "pt-BR",
          timeZone: "America/Sao_Paulo",
          store: "app_store",
          endsAt: iso(endsAt),
        }),
        expectedEmail("ben", {
          locale: "en",
          timeZone: null,
          store: "app_store",
          endsAt: iso(endsAt),
        }),
      ]);
    });

    test("running again, or twice at once, never sends a second email", async () => {
      await account("ana", start + 40 * hour);
      await Promise.all([run(start), run(start)]);
      await run(start + hour);
      await run(start + 2 * hour);
      expect(sent.map((email) => email.to)).toEqual(["ana@example.com"]);
      expect(lookups).toBe(1);
    });

    test("a cancelled, converted, ended or trial-less subscription gets nothing, and is looked up once", async () => {
      const endsAt = start + 40 * hour;
      await account("cancelled", endsAt);
      revenueCat.stopRenewing("cancelled");
      await account("converted", endsAt, { trialing: false });
      await account("ended", endsAt);
      revenueCat.end("ended");
      await account("monthly", endsAt, { trialing: false });
      expect(await run(start)).toEqual({ sent: 0, notATrial: 4, later: 0, failed: 0 });
      await run(start + hour);
      expect(sent).toEqual([]);
      expect(lookups).toBe(4);
    });

    test("a free week that already ended, or ends too soon to cancel in time, gets nothing", async () => {
      await account("ended-yesterday", start - 24 * hour);
      await account("ends-tomorrow", start + 24 * hour);
      expect(await run(start)).toEqual({ sent: 0, notATrial: 0, later: 0, failed: 0 });
      expect(lookups).toBe(0);
    });

    test("an email that fails to send is not marked, goes out on the next run, and only once", async () => {
      await account("ana", start + 47 * hour);
      outage.email = true;
      await expect(run(start)).rejects.toBeInstanceOf(TrialRemindersError);
      expect(sent).toEqual([]);
      outage.email = false;
      expect(await run(start + context.step)).toMatchObject({ sent: 1 });
      await run(start + 2 * context.step);
      expect(sent.map((email) => email.to)).toEqual(["ana@example.com"]);
    });

    test("while RevenueCat can't be reached nobody is marked, and the email goes out once it's back", async () => {
      await account("ana", start + 47 * hour);
      revenueCat.unreachable = true;
      await expect(run(start)).rejects.toMatchObject({
        cause: { code: "subscription_check_failed" },
      });
      revenueCat.unreachable = false;
      await run(start + context.step);
      await run(start + 2 * context.step);
      expect(sent.map((email) => email.to)).toEqual(["ana@example.com"]);
    });

    test("someone who cancelled the free week and later subscribes without one gets nothing", async () => {
      await account("ana", start + 47 * hour);
      revenueCat.stopRenewing("ana");
      await run(start);
      const monthEnd = start + 33 * 24 * hour;
      await account("ana", monthEnd, { trialing: false });
      await run(monthEnd - 47 * hour);
      expect(sent).toEqual([]);
    });

    test("each free week is reminded on the first run within two days of its end, never earlier", async () => {
      const step = context.step;
      const late = Math.min(20 * 60 * 1000, step / 3);
      const endsAt = start + 48 * hour + late;
      await account("ana", endsAt);
      await account("a-moment-too-early", start + 48 * hour + 1);
      await account("on-the-dot", start + 48 * hour + step);
      await account("next-run", start + 48 * hour + step + 1);
      expect(await run(start)).toMatchObject({ sent: 0 });
      expect(await run(start + step)).toMatchObject({ sent: 3 });
      expect(sent.map((email) => email.to)).toEqual([
        "a-moment-too-early@example.com",
        "ana@example.com",
        "on-the-dot@example.com",
      ]);
      const remindedBefore = endsAt - (start + step);
      expect(remindedBefore).toBeLessThanOrEqual(48 * hour);
      expect(remindedBefore).toBeGreaterThan(48 * hour - step);
      expect(await run(start + 2 * step)).toMatchObject({ sent: 1 });
      expect(sent.at(-1)?.to).toBe("next-run@example.com");
    });

    test("when RevenueCat says the free week ends later than the server remembered, the reminder waits for that end", async () => {
      const endsAt = start + 49 * hour;
      await account("ana", endsAt, { storedEndsAt: start + 47 * hour });
      expect(await run(start)).toMatchObject({ sent: 0, later: 1 });
      expect(await run(start + 30 * 60 * 1000)).toMatchObject({ sent: 0, later: 0 });
      expect(await run(start + hour)).toMatchObject({ sent: 1 });
      expect(sent).toEqual([
        expectedEmail("ana", {
          locale: "en",
          timeZone: "America/Sao_Paulo",
          store: "app_store",
          endsAt: iso(endsAt),
        }),
      ]);
      expect(lookups).toBe(2);
    });

    test("a reminder missed for most of a day still goes out while there's time to cancel", async () => {
      await account("ana", start + 25 * hour);
      expect(await run(start)).toMatchObject({ sent: 1 });
    });

    test("checking the subscription remembers the language and time zone to write in", async () => {
      await account("ana", start + 47 * hour, { locale: "en", timeZone: null });
      const request = new Request("http://server.test/subscription", {
        headers: { "accept-language": "pt-BR,pt;q=0.9" },
      });
      Object.defineProperty(request, "cf", { value: { timezone: "America/Manaus" } });
      const response = await getSubscriptionRoute.request(request, undefined, {
        subscriptions: subscriptionStore(context.db),
        revenueCat: revenueCat.revenueCat,
        now: () => iso(start),
        accountId: async () => "ana",
      });
      expect(response.status).toBe(200);
      await run(start);
      expect(sent).toEqual([
        expectedEmail("ana", {
          locale: "pt-BR",
          timeZone: "America/Manaus",
          store: "app_store",
          endsAt: iso(start + 47 * hour),
        }),
      ]);
    });
  });
}
