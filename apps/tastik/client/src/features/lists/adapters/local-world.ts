import {
  eligibleV4Import,
  isV4FreeKind,
  newListPreferences,
  v4FreeLimits,
  type AccountPreferences,
  type Attachment,
  type ConnectedAssistant,
  type Invitation,
  type List,
  type ListDetail,
  type ListPreferences,
  type Member,
  type V4ImportReceipt,
} from "@tastik/contracts";
import type { ListWatch } from "../../../client.ts";
import { counted, itemOf, type ItemRecord } from "../items.ts";
import { fail } from "./local-answers.ts";

export interface Person {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly emailVerified: boolean;
}

export type StoredAttachment = Attachment & { readonly fileKey: string };

export type StoredList = Omit<
  ListDetail,
  | "itemCount"
  | "doneCount"
  | "items"
  | "attachments"
  | "preferences"
  | "members"
  | "role"
  | "shared"
> & {
  readonly owner: string;
  readonly editors: readonly { readonly id: string; readonly joinedAt: string }[];
  readonly invitations: readonly Invitation[];
  readonly records: readonly ItemRecord[];
  readonly attachments: readonly StoredAttachment[];
  readonly preferences: Readonly<Record<string, ListPreferences>>;
};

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

export interface LocalTastikWorld {
  lists: StoredList[];
  readonly ai: LocalTastikAi;
  readonly people: Map<string, Person>;
  readonly files: Map<string, Blob>;
  readonly watchers: Set<ListWatcher>;
  readonly subscribed: Map<string, () => boolean>;
  readonly starterLists: Map<string, string>;
  readonly preferences: Map<string, AccountPreferences>;
  readonly assistants: Map<string, (ConnectedAssistant & { clientId: string })[]>;
  readonly v4Imports: Map<string, { receipt: V4ImportReceipt; listIds: string[] }>;
  readonly newAccountId: () => string;
}

export function createLocalTastikWorld(): LocalTastikWorld {
  let accounts = 0;
  return {
    lists: [],
    ai: createLocalTastikAi(),
    people: new Map(),
    files: new Map(),
    watchers: new Set(),
    subscribed: new Map(),
    starterLists: new Map(),
    preferences: new Map(),
    assistants: new Map(),
    v4Imports: new Map(),
    newAccountId: () => `local-${(accounts += 1)}`,
  };
}

export function canOpen(list: StoredList, accountId: string) {
  return list.owner === accountId || list.editors.some((editor) => editor.id === accountId);
}

export function visibleLists(world: LocalTastikWorld, me: Person) {
  return world.lists.filter((list) => canOpen(list, me.id));
}

export function ownedLists(world: LocalTastikWorld, accountId: string) {
  return world.lists.filter((list) => list.owner === accountId);
}

export function findList(world: LocalTastikWorld, me: Person, listId: string) {
  const list = world.lists.find((entry) => entry.id === listId);
  return list && canOpen(list, me.id) ? list : fail(404, "list_not_found");
}

export function ownersList(world: LocalTastikWorld, me: Person, listId: string) {
  const list = findList(world, me, listId);
  return list.owner === me.id ? list : fail(403, "forbidden");
}

export function findRecord(list: StoredList, itemId: string) {
  return list.records.find((entry) => entry.id === itemId) ?? fail(404, "item_not_found");
}

export function requireTag(list: StoredList, tagId: string | null | undefined) {
  if (tagId === undefined || tagId === null) return;
  if (!list.tags.some((tag) => tag.id === tagId)) fail(404, "tag_not_found");
}

export function sameName(a: string, b: string) {
  return a.toLocaleLowerCase() === b.toLocaleLowerCase();
}

export function byName(a: { readonly name: string }, b: { readonly name: string }) {
  return a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase());
}

export function liveAttachments(list: StoredList) {
  return list.attachments.filter(({ itemId }) =>
    list.records.some((record) => record.id === itemId),
  );
}

export function attachmentOf({ fileKey: _fileKey, ...attachment }: StoredAttachment): Attachment {
  return attachment;
}

export function membersOf(world: LocalTastikWorld, list: StoredList): Member[] {
  const member = (id: string, role: Member["role"]) => {
    const { email, name } = world.people.get(id)!;
    return { id, email, name, role };
  };
  return [
    member(list.owner, "owner"),
    ...list.editors.map((editor) => member(editor.id, "editor")),
  ];
}

export function detailOf(world: LocalTastikWorld, me: Person, list: StoredList): ListDetail {
  const { records, owner, editors, invitations, ...settings } = list;
  return counted({
    ...settings,
    role: owner === me.id ? "owner" : "editor",
    shared: editors.length > 0 || invitations.length > 0,
    attachments: liveAttachments(list).map(attachmentOf),
    items: records.map(itemOf),
    tags: [...list.tags].sort(byName),
    preferences: list.preferences[me.id] ?? newListPreferences,
    members: membersOf(world, list),
    itemCount: 0,
    doneCount: 0,
  });
}

export function summaryOf(world: LocalTastikWorld, me: Person, list: StoredList): List {
  const {
    items: _items,
    tags: _tags,
    attachments: _attachments,
    preferences: _preferences,
    members: _members,
    ...summary
  } = detailOf(world, me, list);
  return summary;
}

export function listChanged(world: LocalTastikWorld, listId: string) {
  for (const watcher of world.watchers) {
    if (watcher.listId === listId) queueMicrotask(() => watcher.watch.changed());
  }
}

export function replaceList(world: LocalTastikWorld, next: StoredList) {
  world.lists = world.lists.map((list) => (list.id === next.id ? next : list));
  listChanged(world, next.id);
}

export function withoutEditors(
  list: StoredList,
  leaving: (accountId: string) => boolean,
): StoredList {
  const preferences = Object.fromEntries(
    Object.entries(list.preferences).filter(([accountId]) => !leaving(accountId)),
  );
  return { ...list, editors: list.editors.filter((editor) => !leaving(editor.id)), preferences };
}

export function v4Selection(world: LocalTastikWorld, accountId: string) {
  const imported = world.v4Imports.get(accountId);
  return imported && eligibleV4Import(imported.receipt) ? imported : null;
}

export function v4ItemCount(world: LocalTastikWorld, listIds: readonly string[]) {
  return world.lists.reduce(
    (sum, list) => sum + (listIds.includes(list.id) ? list.records.length : 0),
    0,
  );
}

export function deselectV4List(world: LocalTastikWorld, list: StoredList) {
  const selected = v4Selection(world, list.owner);
  if (selected) selected.listIds = selected.listIds.filter((id) => id !== list.id);
}

export type ChangeAccess = "edit" | "reduce" | "paid";

export function ownerLapsed(world: LocalTastikWorld, list: StoredList) {
  return world.subscribed.get(list.owner)?.() === false;
}

export function changeRefusal(
  world: LocalTastikWorld,
  me: Person,
  list: StoredList,
  access: ChangeAccess,
) {
  if (!ownerLapsed(world, list)) return undefined;
  if (list.owner !== me.id) return "owner_subscription_required";
  const active = v4Selection(world, me.id);
  if (access === "paid" || !active?.listIds.includes(list.id) || !isV4FreeKind(list.kind)) {
    return "subscription_required";
  }
  const over =
    list.tags.length > v4FreeLimits.tags || v4ItemCount(world, active.listIds) > v4FreeLimits.items;
  return access !== "reduce" && over ? "subscription_required" : undefined;
}

export function forgetAccount(world: LocalTastikWorld, accountId: string) {
  const deleted = ownedLists(world, accountId);
  world.lists = world.lists
    .filter((list) => list.owner !== accountId)
    .map((list) => ({
      ...withoutEditors(list, (editor) => editor === accountId),
      records: list.records.map((record) =>
        record.addedBy === accountId ? { ...record, addedBy: null } : record,
      ),
    }));
  const kept = new Set(
    world.lists.flatMap((list) => list.attachments.map(({ fileKey }) => fileKey)),
  );
  for (const { fileKey } of deleted.flatMap((list) => list.attachments)) {
    if (!kept.has(fileKey)) world.files.delete(fileKey);
  }
  const { people, starterLists, preferences, assistants, v4Imports } = world;
  for (const byAccount of [people, starterLists, preferences, assistants, v4Imports]) {
    byAccount.delete(accountId);
  }
  for (const usage of world.ai.used.keys()) {
    if (usage.startsWith(`${accountId} `)) world.ai.used.delete(usage);
  }
}
