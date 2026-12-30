import type { Computer } from "@porcelain/contracts";
import { user } from "@quintal/auth/server";
import { and, asc, count, eq } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import { CloudError } from "../../errors.ts";
import { later, newSecret, randomLabel } from "../../secrets.ts";
import type { Tunnels } from "../../tunnels.ts";
import { computers } from "./tables.ts";

export type AccountDatabase = AnyD1Database;

export interface Hosting {
  tunnels: Tunnels;
  hostFor: (label: string) => string;
  owners: ReadonlySet<string> | "everyone";
}

const computersPerAccount = 2;
const secondsUntilItsNameIsKnown = 15;

export type ComputerService = ReturnType<typeof computerService>;

export function computerService(binding: AnyD1Database, { tunnels, hostFor, owners }: Hosting) {
  const db = drizzle(binding);

  async function own(accountId: string, computerId: string) {
    const [found] = await db
      .select()
      .from(computers)
      .where(and(eq(computers.accountId, accountId), eq(computers.id, computerId)));
    if (!found) throw new CloudError("not_found");
    return found;
  }

  async function remove(computer: typeof computers.$inferSelect) {
    await db.update(computers).set({ secretHash: null }).where(eq(computers.id, computer.id));
    await tunnels.close(computer);
    await db.delete(computers).where(eq(computers.id, computer.id));
  }

  return {
    own,
    async list(accountId: string, now: string): Promise<Computer[]> {
      const rows = await db
        .select()
        .from(computers)
        .where(eq(computers.accountId, accountId))
        .orderBy(asc(computers.name), asc(computers.linkedAt));
      return Promise.all(
        rows.map(async ({ id, machineId, name, linkedAt, tunnelId, secretHash }) => {
          const canOpen = secretHash !== null && later(linkedAt, secondsUntilItsNameIsKnown) < now;
          const online = canOpen && (await tunnels.isOnline(tunnelId));
          return { id, machineId, name, linkedAt, online };
        }),
      );
    },
    async requireRoom(accountId: string) {
      const [account] = await db
        .select({ email: user.email })
        .from(user)
        .where(eq(user.id, accountId));
      if (!account || (owners !== "everyone" && !owners.has(account.email.toLowerCase()))) {
        throw new CloudError("linking_closed");
      }
      const [held] = await db
        .select({ rows: count() })
        .from(computers)
        .where(eq(computers.accountId, accountId));
      if ((held?.rows ?? 0) >= computersPerAccount) throw new CloudError("too_many_computers");
    },
    async add(accountId: string, computer: { id: string; name: string; linkedAt: string }) {
      const host = hostFor(randomLabel());
      const tunnel = await tunnels.open(computer.id, host);
      try {
        await db.insert(computers).values({ accountId, ...computer, host, ...tunnel });
      } catch (error) {
        await tunnels.close(tunnel);
        throw error;
      }
    },
    async startUsing(computerId: string) {
      const [found] = await db
        .select({ host: computers.host, tunnelId: computers.tunnelId, email: user.email })
        .from(computers)
        .innerJoin(user, eq(user.id, computers.accountId))
        .where(eq(computers.id, computerId));
      if (!found) return undefined;
      const { host, tunnelId, email } = found;
      const tunnelToken = await tunnels.token(tunnelId);
      const { secret, hash } = await newSecret();
      return {
        linked: { computerId, secret, host, tunnelToken, email },
        trust: () =>
          db.update(computers).set({ secretHash: hash }).where(eq(computers.id, computerId)),
      };
    },
    async withSecret(secretHash: string) {
      const [found] = await db
        .select({ computer: computers, email: user.email })
        .from(computers)
        .innerJoin(user, eq(user.id, computers.accountId))
        .where(eq(computers.secretHash, secretHash));
      if (!found) throw new CloudError("not_linked");
      return found;
    },
    async introduce({ id, accountId }: typeof computers.$inferSelect, machineId: string) {
      const same = and(eq(computers.accountId, accountId), eq(computers.machineId, machineId));
      await db.batch([
        db.update(computers).set({ machineId: null }).where(same),
        db.update(computers).set({ machineId }).where(eq(computers.id, id)),
      ]);
    },
    remove,
    async removeAll(accountId: string) {
      const rows = await db.select().from(computers).where(eq(computers.accountId, accountId));
      for (const computer of rows) await remove(computer);
    },
  };
}
