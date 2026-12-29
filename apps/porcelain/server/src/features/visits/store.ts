import { session } from "@quintal/auth/server";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import { CloudError } from "../../errors.ts";
import { hashOf, later, newSecret } from "../../secrets.ts";
import { computers } from "../computers/tables.ts";
import { visits } from "./tables.ts";

const secondsToEnter = 60;
const secondsToStay = 30 * 24 * 60 * 60;

export type VisitService = ReturnType<typeof visitService>;

export function visitService(binding: AnyD1Database) {
  const db = drizzle(binding);

  async function openVisit(visitId: string, now: string) {
    const [open] = await db
      .select({ computerId: computers.id, secretHash: computers.secretHash })
      .from(visits)
      .innerJoin(computers, eq(computers.id, visits.computerId))
      .innerJoin(session, eq(session.id, visits.sessionId))
      .where(
        and(
          eq(visits.id, visitId),
          eq(session.userId, computers.accountId),
          isNull(visits.codeHash),
          gt(visits.expiresAt, now),
          gt(session.expiresAt, new Date(now)),
        ),
      );
    return open;
  }

  return {
    async start(computerId: string, sessionId: string, now: string) {
      const { secret: code, hash: codeHash } = await newSecret();
      await db.batch([
        db.delete(visits).where(lt(visits.expiresAt, now)),
        db.insert(visits).values({
          id: crypto.randomUUID(),
          computerId,
          sessionId,
          codeHash,
          codeExpiresAt: later(now, secondsToEnter),
          expiresAt: later(now, secondsToStay),
        }),
      ]);
      return code;
    },
    async enter(computerId: string, code: string, now: string) {
      const [entered] = await db
        .update(visits)
        .set({ codeHash: null })
        .where(
          and(
            eq(visits.computerId, computerId),
            eq(visits.codeHash, await hashOf(code)),
            gt(visits.codeExpiresAt, now),
          ),
        )
        .returning({ visitId: visits.id });
      if (!entered) throw new CloudError("not_found");
      return entered;
    },
    async isOpen(secretHash: string, visitId: string, now: string) {
      return (await openVisit(visitId, now))?.secretHash === secretHash;
    },
    async computerOf(visitId: string, now: string) {
      const open = await openVisit(visitId, now);
      if (!open?.secretHash) throw new CloudError("not_found");
      return open.computerId;
    },
  };
}
