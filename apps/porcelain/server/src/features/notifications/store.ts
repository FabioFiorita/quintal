import type { RegisterPhone } from "@porcelain/contracts";
import { session } from "@quintal/auth/server";
import { and, eq, gt, inArray, ne } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import { phones } from "./tables.ts";

export type PhoneService = ReturnType<typeof phoneService>;

export function phoneService(binding: AnyD1Database) {
  const db = drizzle(binding);
  return {
    async register(sessionId: string, phone: RegisterPhone) {
      await db.batch([
        db
          .delete(phones)
          .where(and(eq(phones.pushToken, phone.pushToken), ne(phones.sessionId, sessionId))),
        db
          .insert(phones)
          .values({ sessionId, ...phone })
          .onConflictDoUpdate({ target: phones.sessionId, set: phone }),
      ]);
    },
    of: (accountId: string, now: string) =>
      db
        .select({ pushToken: phones.pushToken, language: phones.language })
        .from(phones)
        .innerJoin(session, eq(session.id, phones.sessionId))
        .where(and(eq(session.userId, accountId), gt(session.expiresAt, new Date(now)))),
    async forget(pushTokens: string[]) {
      if (pushTokens.length === 0) return;
      await db.delete(phones).where(inArray(phones.pushToken, pushTokens));
    },
  };
}
