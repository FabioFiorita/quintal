import type { Computer, News } from "@porcelain/contracts";
import { session, user } from "@quintal/auth/server";
import { and, asc, count, eq, gt, isNotNull } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import { CloudError } from "../../errors.ts";
import { newSecret, randomLabel } from "../../secrets.ts";
import type { Tunnels } from "../../tunnels.ts";
import { computers } from "./tables.ts";

export type AccountDatabase = AnyD1Database;

export interface Hosting {
  tunnels: Tunnels;
  hostFor: (label: string) => string;
  owners: ReadonlySet<string> | "everyone";
}

const computersPerAccount = 2;

export type ComputerService = ReturnType<typeof computerService>;

type Row = typeof computers.$inferSelect;

const holds = ({ news }: Pick<Row, "news">, { topicId, projectId }: Held) =>
  topicId === undefined
    ? news?.projects.some((one) => one.projectId === projectId)
    : news?.topics.some((one) => one.topicId === topicId);

interface Held {
  topicId?: string | undefined;
  projectId?: string | undefined;
}

export function computerService(
  binding: AnyD1Database,
  files: { removeAll: (computerId: string) => Promise<unknown> },
  { tunnels, hostFor, owners }: Hosting,
) {
  const db = drizzle(binding);

  async function own(accountId: string, computerId: string) {
    const [found] = await db
      .select()
      .from(computers)
      .where(and(eq(computers.accountId, accountId), eq(computers.id, computerId)));
    if (!found) throw new CloudError("not_found");
    return found;
  }

  const linked = (accountId: string) =>
    db
      .select()
      .from(computers)
      .where(and(eq(computers.accountId, accountId), isNotNull(computers.secretHash)));

  async function remove(computer: Row) {
    await db.update(computers).set({ secretHash: null }).where(eq(computers.id, computer.id));
    await tunnels.close(computer);
    await files.removeAll(computer.id);
    await db.delete(computers).where(eq(computers.id, computer.id));
  }

  return {
    own,
    linked,
    async holding(accountId: string, held: Held) {
      const found = (await linked(accountId)).find((one) => holds(one, held));
      if (!found) throw new CloudError("not_found");
      return found;
    },
    async shownTo(sessionId: string, topicId: string, now: string) {
      const rows = await db
        .select({ id: computers.id, host: computers.host, news: computers.news })
        .from(computers)
        .innerJoin(session, eq(session.userId, computers.accountId))
        .where(
          and(
            eq(session.id, sessionId),
            gt(session.expiresAt, new Date(now)),
            isNotNull(computers.secretHash),
          ),
        );
      const found = rows.find((one) => holds(one, { topicId }));
      if (!found) throw new CloudError("not_found");
      return found;
    },
    async news(accountId: string): Promise<News> {
      const all = (await linked(accountId)).flatMap(({ news }) => news ?? []);
      return {
        projects: all.flatMap(({ projects }) => projects),
        topics: all.flatMap(({ topics }) => topics),
      };
    },
    async list(accountId: string): Promise<Computer[]> {
      const rows = await db
        .select()
        .from(computers)
        .where(eq(computers.accountId, accountId))
        .orderBy(asc(computers.name), asc(computers.linkedAt));
      return Promise.all(
        rows.map(async ({ id, machineId, name, linkedAt, tunnelId, secretHash }) => ({
          id,
          machineId,
          name,
          linkedAt,
          online: secretHash !== null && (await tunnels.isOnline(tunnelId)),
        })),
      );
    },
    async requireRoom(accountId: string) {
      const [account] = await db
        .select({ email: user.email })
        .from(user)
        .where(and(eq(user.id, accountId), eq(user.emailVerified, true)));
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
    async keepNews({ id, accountId }: Row, machineId: string, news: News) {
      const same = and(eq(computers.accountId, accountId), eq(computers.machineId, machineId));
      await db.batch([
        db.update(computers).set({ machineId: null, news: null }).where(same),
        db.update(computers).set({ machineId, news }).where(eq(computers.id, id)),
      ]);
    },
    remove,
    async removeAll(accountId: string) {
      const rows = await db.select().from(computers).where(eq(computers.accountId, accountId));
      for (const computer of rows) await remove(computer);
    },
  };
}
