import { and, desc, eq, lte } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { SyncedTopicStore } from "./domain.ts";
import { syncedTopics } from "./tables.ts";

export function syncedTopicStore(binding: D1Database): SyncedTopicStore {
  const db = drizzle(binding);
  return {
    async list(accountId) {
      const found = await db
        .select({ record: syncedTopics.record })
        .from(syncedTopics)
        .where(eq(syncedTopics.accountId, accountId))
        .orderBy(desc(syncedTopics.updatedAt));
      return found.map(({ record }) => record);
    },
    async saveUnlessOlder(accountId, record) {
      const { id: topicId, projectId, version, updatedAt } = record.topic;
      const saved = { projectId, version, updatedAt, record };
      await db
        .insert(syncedTopics)
        .values({ accountId, topicId, ...saved })
        .onConflictDoUpdate({
          target: [syncedTopics.accountId, syncedTopics.topicId],
          set: saved,
          setWhere: lte(syncedTopics.version, version),
        });
    },
    async removeProject(accountId, projectId) {
      await db
        .delete(syncedTopics)
        .where(and(eq(syncedTopics.accountId, accountId), eq(syncedTopics.projectId, projectId)));
    },
  };
}
