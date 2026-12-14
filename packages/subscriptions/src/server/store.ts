import { and, asc, eq, gt, inArray, isNull, lt, lte, or, sql } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import { rememberReader, user } from "@quintal/auth/server";
import type { SubscriptionStore } from "./domain.ts";
import { subscriptions, trialReminders } from "./tables.ts";
import type { TrialReminderStore } from "./trial-reminders.ts";

export function subscriptionStore(binding: AnyD1Database): SubscriptionStore {
  const db = drizzle(binding);
  return {
    async existingAccounts(ids) {
      const rows = await db
        .select({ id: user.id })
        .from(user)
        .where(inArray(user.id, sql`(select value from json_each(${JSON.stringify(ids)}))`));
      return rows.map(({ id }) => id);
    },
    async get(accountId) {
      const [row] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.accountId, accountId));
      return row
        ? { active: row.active, expiresAt: row.expiresAt, checkedAt: row.checkedAt }
        : null;
    },
    async save(accountId, subscription) {
      await db
        .insert(subscriptions)
        .values({ accountId, ...subscription })
        .onConflictDoUpdate({ target: subscriptions.accountId, set: subscription });
    },
    async rememberReader(accountId, reader) {
      await rememberReader(binding, accountId, reader);
    },
  };
}

export function trialReminderStore(binding: AnyD1Database): TrialReminderStore {
  const db = drizzle(binding);
  const reminder = (accountId: string, periodEndsAt: string) =>
    and(eq(trialReminders.accountId, accountId), eq(trialReminders.periodEndsAt, periodEndsAt));
  const lapsedClaim = (claimsBefore: string) =>
    and(eq(trialReminders.state, "sending"), lt(trialReminders.updatedAt, claimsBefore));

  return {
    async candidates({ after, until, claimsBefore }, limit) {
      const rows = await db
        .select({
          accountId: subscriptions.accountId,
          email: user.email,
          periodEndsAt: subscriptions.expiresAt,
          locale: user.locale,
          timeZone: user.timeZone,
        })
        .from(subscriptions)
        .innerJoin(user, eq(user.id, subscriptions.accountId))
        .leftJoin(
          trialReminders,
          and(
            eq(trialReminders.accountId, subscriptions.accountId),
            eq(trialReminders.periodEndsAt, subscriptions.expiresAt),
          ),
        )
        .where(
          and(
            eq(subscriptions.active, true),
            gt(subscriptions.expiresAt, after),
            lte(subscriptions.expiresAt, until),
            or(isNull(trialReminders.accountId), lapsedClaim(claimsBefore)),
          ),
        )
        .orderBy(asc(subscriptions.expiresAt))
        .limit(limit);
      return rows.flatMap(({ periodEndsAt, ...row }) =>
        periodEndsAt === null ? [] : [{ ...row, periodEndsAt }],
      );
    },
    async claim({ accountId, periodEndsAt }, now, claimsBefore) {
      const claimed = await db
        .insert(trialReminders)
        .values({ accountId, periodEndsAt, state: "sending", updatedAt: now })
        .onConflictDoUpdate({
          target: [trialReminders.accountId, trialReminders.periodEndsAt],
          set: { updatedAt: now },
          setWhere: lapsedClaim(claimsBefore),
        })
        .returning({ accountId: trialReminders.accountId });
      return claimed.length === 1;
    },
    async release({ accountId, periodEndsAt }) {
      await db
        .delete(trialReminders)
        .where(and(reminder(accountId, periodEndsAt), eq(trialReminders.state, "sending")));
    },
    async settle({ accountId, periodEndsAt }, state, now) {
      await db
        .update(trialReminders)
        .set({ state, updatedAt: now })
        .where(reminder(accountId, periodEndsAt));
    },
    async postpone(key, periodEndsAt) {
      await db.batch([
        db
          .update(subscriptions)
          .set({ expiresAt: periodEndsAt })
          .where(
            and(
              eq(subscriptions.accountId, key.accountId),
              eq(subscriptions.expiresAt, key.periodEndsAt),
            ),
          ),
        db.delete(trialReminders).where(reminder(key.accountId, key.periodEndsAt)),
      ]);
    },
  };
}
