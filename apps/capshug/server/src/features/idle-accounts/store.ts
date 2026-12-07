import { and, asc, eq, inArray, isNotNull, isNull, lt, lte, notExists, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { user } from "@quintal/auth/server";
import { subscriptions } from "@quintal/subscriptions/server";
import { boundParametersPerQuery, chunks } from "../doses/store.ts";
import { devices } from "../reminders/tables.ts";
import { finalWarningBeforeMs, type IdleAccountStore, type IdleStretch } from "./domain.ts";
import { appOpens, idleAccounts } from "./tables.ts";

export function idleAccountStore(binding: D1Database): IdleAccountStore {
  const db = drizzle(binding);
  const stretch = ({ accountId, openedAt }: IdleStretch) =>
    and(eq(idleAccounts.accountId, accountId), eq(idleAccounts.openedAt, openedAt));
  const unclaimed = (claimsBefore: string) =>
    or(isNull(idleAccounts.claimedAt), lt(idleAccounts.claimedAt, claimsBefore));

  return {
    async recordOpened(accountId, { language, timeZone }, now, unchangedSince) {
      await db
        .insert(appOpens)
        .values({ accountId, openedAt: now, language, timeZone })
        .onConflictDoUpdate({
          target: appOpens.accountId,
          set: { openedAt: now, language, timeZone },
          setWhere: or(
            lt(appOpens.openedAt, unchangedSince),
            sql`${appOpens.language} is not ${language}`,
            sql`${appOpens.timeZone} is not ${timeZone}`,
          ),
        });
    },
    async startClocks(now) {
      await db.run(
        sql`insert into ${appOpens} (account_id, opened_at) select ${user.id}, ${now} from ${user} where ${notExists(
          db
            .select({ one: sql`1` })
            .from(appOpens)
            .where(eq(appOpens.accountId, user.id)),
        )} on conflict do nothing`,
      );
    },
    async due({ now, askedBefore, warnedBefore, claimsBefore }, limit) {
      const finalWarningFrom = new Date(Date.parse(now) + finalWarningBeforeMs).toISOString();
      const rows = await db
        .select({
          accountId: appOpens.accountId,
          openedAt: appOpens.openedAt,
          email: user.email,
          language: sql<
            string | null
          >`coalesce(${appOpens.language}, (select ${devices.language} from ${devices} where ${devices.accountId} = ${appOpens.accountId} order by ${devices.updatedAt} desc limit 1))`,
          timeZone: appOpens.timeZone,
          askedAt: idleAccounts.askedAt,
          firstWarningAt: idleAccounts.firstWarningAt,
          finalWarningAt: idleAccounts.finalWarningAt,
          deletesAt: idleAccounts.deletesAt,
        })
        .from(appOpens)
        .innerJoin(user, eq(user.id, appOpens.accountId))
        .leftJoin(
          idleAccounts,
          and(
            eq(idleAccounts.accountId, appOpens.accountId),
            eq(idleAccounts.openedAt, appOpens.openedAt),
          ),
        )
        .leftJoin(subscriptions, eq(subscriptions.accountId, appOpens.accountId))
        .where(
          and(
            lte(appOpens.openedAt, askedBefore),
            or(
              isNull(subscriptions.accountId),
              eq(subscriptions.active, false),
              and(isNotNull(subscriptions.expiresAt), lte(subscriptions.expiresAt, now)),
            ),
            unclaimed(claimsBefore),
            or(
              isNull(idleAccounts.askedAt),
              and(isNull(idleAccounts.firstWarningAt), lte(appOpens.openedAt, warnedBefore)),
              and(
                isNotNull(idleAccounts.firstWarningAt),
                isNull(idleAccounts.finalWarningAt),
                lte(idleAccounts.deletesAt, finalWarningFrom),
              ),
              and(isNotNull(idleAccounts.finalWarningAt), lte(idleAccounts.deletesAt, now)),
            ),
          ),
        )
        .orderBy(asc(appOpens.openedAt))
        .limit(limit);
      return rows;
    },
    async claim({ accountId, openedAt }, now, claimsBefore) {
      const claimed = await db
        .insert(idleAccounts)
        .values({ accountId, openedAt, claimedAt: now })
        .onConflictDoUpdate({
          target: [idleAccounts.accountId, idleAccounts.openedAt],
          set: { claimedAt: now },
          setWhere: unclaimed(claimsBefore),
        })
        .returning({ accountId: idleAccounts.accountId });
      return claimed.length === 1;
    },
    async release(key) {
      await db.update(idleAccounts).set({ claimedAt: null }).where(stretch(key));
    },
    async settle(key, done) {
      await db
        .update(idleAccounts)
        .set({ ...done, claimedAt: null })
        .where(stretch(key));
    },
    async openedAt(accountId) {
      const [row] = await db
        .select({ openedAt: appOpens.openedAt })
        .from(appOpens)
        .where(eq(appOpens.accountId, accountId));
      return row?.openedAt ?? null;
    },
    async asked(accountIds) {
      const asked = new Set<string>();
      for (const some of chunks([...accountIds], boundParametersPerQuery)) {
        const rows = await db
          .select({ accountId: idleAccounts.accountId })
          .from(idleAccounts)
          .innerJoin(
            appOpens,
            and(
              eq(appOpens.accountId, idleAccounts.accountId),
              eq(appOpens.openedAt, idleAccounts.openedAt),
            ),
          )
          .where(and(inArray(idleAccounts.accountId, some), isNotNull(idleAccounts.askedAt)));
        for (const { accountId } of rows) asked.add(accountId);
      }
      return asked;
    },
  };
}
