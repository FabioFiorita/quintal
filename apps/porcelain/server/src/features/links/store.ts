import { and, eq, gt, isNotNull, isNull, lt } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import { CloudError } from "../../errors.ts";
import { hashOf, later, newSecret } from "../../secrets.ts";
import type { ComputerService } from "../computers/store.ts";
import { computerLinks } from "./tables.ts";

const secondsToApprove = 10 * 60;

export type LinkService = ReturnType<typeof linkService>;

export function linkService(binding: AnyD1Database, computers: ComputerService) {
  const db = drizzle(binding);

  async function waiting(code: string, now: string) {
    return and(
      eq(computerLinks.codeHash, await hashOf(code)),
      isNull(computerLinks.computerId),
      gt(computerLinks.expiresAt, now),
    );
  }

  return {
    async start(name: string, now: string) {
      const [code, secret] = [await newSecret(), await newSecret()];
      const expiresAt = later(now, secondsToApprove);
      await db.batch([
        db.delete(computerLinks).where(lt(computerLinks.expiresAt, now)),
        db
          .insert(computerLinks)
          .values({ codeHash: code.hash, secretHash: secret.hash, name, expiresAt }),
      ]);
      return { code: code.secret, secret: secret.secret, expiresAt };
    },
    async request(code: string, now: string) {
      const [found] = await db
        .select({ name: computerLinks.name, expiresAt: computerLinks.expiresAt })
        .from(computerLinks)
        .where(await waiting(code, now));
      if (!found) throw new CloudError("not_found");
      return found;
    },
    async approve(accountId: string, code: string, now: string) {
      await computers.requireRoom(accountId);
      const computerId = crypto.randomUUID();
      const [taken] = await db
        .update(computerLinks)
        .set({ computerId })
        .where(await waiting(code, now))
        .returning();
      if (!taken) throw new CloudError("not_found");
      try {
        await computers.add(accountId, { id: computerId, name: taken.name, linkedAt: now });
      } catch (error) {
        await db
          .update(computerLinks)
          .set({ computerId: null })
          .where(eq(computerLinks.codeHash, taken.codeHash));
        throw error;
      }
    },
    async collect(secret: string, now: string) {
      const own = and(
        eq(computerLinks.secretHash, await hashOf(secret)),
        gt(computerLinks.expiresAt, now),
      );
      const [link] = await db.select().from(computerLinks).where(own);
      if (!link) throw new CloudError("not_found");
      const made = link.computerId ? await computers.startUsing(link.computerId) : undefined;
      if (!made) return { status: "waiting" as const };
      const [collected] = await db
        .delete(computerLinks)
        .where(and(own, isNotNull(computerLinks.computerId)))
        .returning();
      if (!collected) throw new CloudError("not_found");
      await made.trust();
      return { status: "linked" as const, ...made.linked };
    },
  };
}
