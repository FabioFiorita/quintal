import type {
  AccountPreferences,
  ConnectedAssistant,
  ItemRecord,
  ListPreferences,
  Tag,
  V4ImportReceipt,
} from "@tastik/contracts";
import type {
  AttachmentRecord,
  InvitationRecord,
  ListRecord,
  ListRooms,
  OAuthClient,
} from "@tastik/server/domain";
import type { ListWatch } from "../../../client.ts";

export interface Person {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly emailVerified: boolean;
}

export interface LocalPlanState {
  active(): boolean;
  inFreeTrial(): boolean;
}

export interface ListWatcher {
  readonly listId: string;
  readonly accountId: string;
  readonly watch: ListWatch;
}

export interface LocalTastikAi {
  answer(...outputs: unknown[]): void;
  unreachable: boolean;
  readonly answers: unknown[];
  readonly used: Map<string, number>;
}

export type StoredList = ListRecord & { readonly ownerId: string };
export type StoredItem = ItemRecord & { readonly position: number };
export type StoredTag = Tag & { readonly listId: string };
export type StoredAttachment = AttachmentRecord & { readonly deletedAt: string | null };

export interface LocalTables {
  lists: StoredList[];
  items: StoredItem[];
  tags: StoredTag[];
  members: { readonly listId: string; readonly accountId: string; readonly joinedAt: string }[];
  invitations: InvitationRecord[];
  attachments: StoredAttachment[];
  listPreferences: {
    readonly accountId: string;
    readonly listId: string;
    readonly preferences: ListPreferences;
  }[];
  v4ActiveLists: { readonly accountId: string; readonly listId: string }[];
  readonly accountPreferences: Map<string, AccountPreferences>;
  readonly starterLists: Map<string, string>;
  readonly v4Imports: Map<string, V4ImportReceipt>;
  readonly oauthClients: Map<string, OAuthClient>;
  assistants: (ConnectedAssistant & { readonly accountId: string; readonly clientId: string })[];
}

export interface LocalTastikWorld {
  readonly tables: LocalTables;
  readonly ai: LocalTastikAi;
  readonly people: Map<string, Person>;
  readonly plans: Map<string, LocalPlanState>;
  readonly files: Map<string, Blob>;
  readonly watchers: Set<ListWatcher>;
  readonly rooms: ListRooms;
  seeded: Promise<void>;
  readonly newAccountId: () => string;
}

function createLocalTastikAi(): LocalTastikAi {
  const answers: unknown[] = [];
  return {
    answers,
    unreachable: false,
    used: new Map(),
    answer: (...outputs) => {
      answers.push(...outputs);
    },
  };
}

function localRooms(watchers: Set<ListWatcher>): ListRooms {
  return {
    changed(listId) {
      for (const watcher of watchers) {
        if (watcher.listId === listId) queueMicrotask(() => watcher.watch.changed());
      }
    },
    removed(listId, accountIds) {
      for (const watcher of watchers) {
        if (watcher.listId !== listId || !accountIds.includes(watcher.accountId)) continue;
        watchers.delete(watcher);
        queueMicrotask(() => {
          watcher.watch.ended();
          watcher.watch.changed();
        });
      }
    },
  };
}

export function createLocalTastikWorld(): LocalTastikWorld {
  let accounts = 0;
  const watchers = new Set<ListWatcher>();
  return {
    tables: {
      lists: [],
      items: [],
      tags: [],
      members: [],
      invitations: [],
      attachments: [],
      listPreferences: [],
      v4ActiveLists: [],
      accountPreferences: new Map(),
      starterLists: new Map(),
      v4Imports: new Map(),
      oauthClients: new Map(),
      assistants: [],
    },
    ai: createLocalTastikAi(),
    people: new Map(),
    plans: new Map(),
    files: new Map(),
    watchers,
    rooms: localRooms(watchers),
    seeded: Promise.resolve(),
    newAccountId: () => `local-${(accounts += 1)}`,
  };
}

export function compareText(a: string, b: string) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function canOpen({ members }: LocalTables, list: StoredList, accountId: string) {
  return (
    list.ownerId === accountId ||
    members.some((member) => member.listId === list.id && member.accountId === accountId)
  );
}

export function touchList(tables: LocalTables, listId: string, updatedAt: string) {
  tables.lists = tables.lists.map((list) => (list.id === listId ? { ...list, updatedAt } : list));
}

export function isLive({ items }: LocalTables, attachment: StoredAttachment) {
  return (
    attachment.deletedAt === null &&
    items.some((item) => item.id === attachment.itemId && item.listId === attachment.listId)
  );
}

export function planEnded({ plans }: LocalTastikWorld, accountId: string) {
  return plans.get(accountId)?.active() === false;
}

export function forgetAccount({ tables, people, files, ai }: LocalTastikWorld, accountId: string) {
  tables.starterLists.delete(accountId);
  tables.v4Imports.delete(accountId);
  tables.assistants = tables.assistants.filter((assistant) => assistant.accountId !== accountId);
  people.delete(accountId);
  tables.attachments = tables.attachments.filter((attachment) => isLive(tables, attachment));
  const kept = new Set(tables.attachments.map(({ fileKey }) => fileKey));
  for (const fileKey of files.keys()) {
    if (!kept.has(fileKey)) files.delete(fileKey);
  }
  for (const usage of ai.used.keys()) {
    if (usage.startsWith(`${accountId} `)) ai.used.delete(usage);
  }
}
