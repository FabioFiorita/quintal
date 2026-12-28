import type { SyncedTopic } from "@porcelain/contracts";

export interface SyncedTopicStore {
  list(accountId: string): Promise<SyncedTopic[]>;
  saveUnlessOlder(accountId: string, synced: SyncedTopic): Promise<void>;
  removeProject(accountId: string, projectId: string): Promise<void>;
}
