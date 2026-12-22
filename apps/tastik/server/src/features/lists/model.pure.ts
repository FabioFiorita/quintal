import type { Attachment, AttachmentRecord } from "../attachments/domain.ts";

export type ItemKind = "simple" | "stepper" | "calculator" | "kanban";
export type ListKind = ItemKind | "multi";
export type Stage = "todo" | "doing" | "done";
export type ListSort = "created" | "updated" | "name";
export type ListIcon =
  | "list"
  | "cart"
  | "luggage"
  | "house"
  | "gift"
  | "utensils"
  | "book"
  | "briefcase"
  | "heart"
  | "star"
  | "plane"
  | "wrench"
  | "dumbbell"
  | "paw"
  | "car"
  | "sprout";
export type ListColor =
  | "stone"
  | "red"
  | "orange"
  | "amber"
  | "green"
  | "teal"
  | "sky"
  | "blue"
  | "violet"
  | "pink";
export type ItemSort = "manual" | ListSort;
export type Role = "owner" | "editor";

export interface List {
  id: string;
  name: string;
  kind: ListKind;
  icon: ListIcon;
  color: ListColor;
  hideCheckboxes: boolean;
  showTotal: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ListSettings {
  icon: ListIcon;
  color: ListColor;
  hideCheckboxes: boolean;
}

export interface ListPreferences {
  showCompleted: boolean;
  itemSort: { by: ItemSort; ascending: boolean };
}

export interface AccountPreferences {
  listSort: { by: ListSort; ascending: boolean };
  lastListId: string | null;
}

export interface ListAccess extends List {
  role: Role;
  shared: boolean;
}

export interface ListSummary extends ListAccess {
  itemCount: number;
  doneCount: number;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  role: Role;
}

interface ItemBase {
  id: string;
  listId: string;
  name: string;
  notes: string;
  url: string | null;
  tagId: string | null;
  addedBy: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type Item =
  | (ItemBase & { kind: "simple"; done: boolean })
  | (ItemBase & { kind: "stepper"; done: boolean; count: number; step: number })
  | (ItemBase & { kind: "calculator"; done: boolean; count: number; amount: number })
  | (ItemBase & { kind: "kanban"; stage: Stage });

export interface Tag {
  id: string;
  name: string;
}

export interface RecentList {
  list: List;
  ownerId: string;
  items: Item[];
  preferences: ListPreferences | undefined;
}

export interface ListDetail extends ListSummary {
  items: Item[];
  tags: Tag[];
  attachments: Attachment[];
  preferences: ListPreferences;
  members: Member[];
}

export interface ItemRecord extends ItemBase {
  kind: ItemKind;
  done: boolean | null;
  count: number | null;
  step: number | null;
  amount: number | null;
  stage: Stage | null;
}

export interface ItemChanges {
  name?: string;
  notes?: string;
  url?: string | null;
  tagId?: string | null;
  done?: boolean;
  count?: number;
  step?: number;
  amount?: number;
  stage?: Stage;
}

export interface NewItem extends ItemChanges {
  name: string;
  kind?: ItemKind;
}

export interface ItemEdit {
  id: string;
  version: number;
  name?: string;
  notes?: string;
  url?: string | null;
  tagId?: string | null;
}

export type BulkItems =
  | { action: "edit"; edits: ItemEdit[] }
  | { action: "complete" | "reopen"; itemIds?: string[] }
  | {
      action: "undoAdd";
      expected: {
        id: string;
        version: number;
        updatedAt: string;
        state: boolean | Stage;
        count: number | null;
      }[];
    }
  | { action: "delete"; itemIds: string[] }
  | { action: "tag"; itemIds: string[]; tagId: string | null }
  | { action: "deleteCompleted" | "reverseSigns" };

export type ListReference = Pick<List, "id" | "name" | "kind" | "icon" | "color">;

export interface SearchMatches {
  lists: ListReference[];
  tags: { list: ListReference; tag: Tag }[];
  items: { list: ListReference; record: ItemRecord }[];
}

export type ListsErrorCode =
  | "not_signed_in"
  | "invalid_input"
  | "list_not_found"
  | "item_not_found"
  | "item_kind_not_allowed"
  | "list_limit_reached"
  | "item_limit_reached"
  | "too_many_changes"
  | "id_taken"
  | "item_changed"
  | "tag_not_found"
  | "tag_name_taken"
  | "tag_limit_reached"
  | "forbidden"
  | "email_not_verified"
  | "invitation_not_found"
  | "collaborator_not_found"
  | "already_on_list"
  | "collaborator_limit_reached"
  | "attachment_not_found"
  | "file_too_large"
  | "storage_limit_exceeded"
  | "owner_subscription_required"
  | "starter_list_made";

export const statusFor: Record<ListsErrorCode, 400 | 401 | 402 | 403 | 404 | 409 | 413 | 429> = {
  not_signed_in: 401,
  invalid_input: 400,
  item_kind_not_allowed: 400,
  list_not_found: 404,
  item_not_found: 404,
  list_limit_reached: 409,
  item_limit_reached: 409,
  too_many_changes: 429,
  id_taken: 409,
  item_changed: 409,
  tag_not_found: 404,
  tag_name_taken: 409,
  tag_limit_reached: 409,
  forbidden: 403,
  email_not_verified: 403,
  invitation_not_found: 404,
  collaborator_not_found: 404,
  already_on_list: 409,
  collaborator_limit_reached: 409,
  attachment_not_found: 404,
  file_too_large: 413,
  storage_limit_exceeded: 409,
  owner_subscription_required: 402,
  starter_list_made: 409,
};

export class ListsError extends Error {
  readonly code: ListsErrorCode;

  constructor(code: ListsErrorCode) {
    super(code);
    this.name = "ListsError";
    this.code = code;
  }
}

export interface ListRules {
  limits: {
    listsPerAccount: number;
    itemsPerList: number;
    tagsPerList: number;
    searchResults: number;
    collaboratorsPerList: number;
  };
  newListDefaults: ListSettings;
  listSettingsFor: (kind: ListKind) => { showsTotalWhenNew: boolean };
  isDone: (item: Item) => boolean;
  newListPreferences: ListPreferences;
  newAccountPreferences: AccountPreferences;
  itemFields: Record<ItemKind, readonly string[]>;
  versionedItemFields: readonly string[];
  newItemDefaults: {
    simple: { done: boolean };
    stepper: { done: boolean; count: number; step: number };
    calculator: { done: boolean; count: number; amount: number };
    kanban: { stage: Stage };
  };
}

export interface ListStore {
  forV4Owner(accountId: string, listId: string | undefined, reducing: boolean): Promise<ListStore>;
  lists(accountId: string): Promise<ListSummary[]>;
  recentLists(accountId: string, limit: number): Promise<RecentList[]>;
  list(accountId: string, listId: string): Promise<ListAccess | undefined>;
  listOwner(accountId: string, listId: string): Promise<string | undefined>;
  listDetail(
    accountId: string,
    listId: string,
  ): Promise<
    | {
        list: ListAccess;
        items: Item[];
        tags: Tag[];
        attachments: AttachmentRecord[];
        preferences: ListPreferences | undefined;
        members: Member[];
      }
    | undefined
  >;
  listRecords(
    accountId: string,
    listId: string,
  ): Promise<{ list: ListAccess; records: ItemRecord[] } | undefined>;
  itemAddition(
    accountId: string,
    listId: string,
    itemId: string,
    tagId: string | null,
  ): Promise<
    | {
        list: ListAccess;
        itemListId: string | undefined;
        itemCount: number;
        tagListId: string | undefined;
      }
    | undefined
  >;
  countLists(ownerId: string): Promise<number>;
  countItems(listId: string): Promise<number>;
  insertList(ownerId: string, list: List): Promise<void>;
  updateList(list: List, converted?: ItemRecord[]): Promise<void>;
  deleteList(listId: string): Promise<void>;
  deleteOwnedBy(ownerId: string): Promise<void>;
  insertItem(item: Item, before: string | null): Promise<void>;
  insertItems(listId: string, items: Item[], updatedAt: string): Promise<void>;
  itemListId(itemId: string): Promise<string | undefined>;
  itemRecords(listId: string): Promise<ItemRecord[]>;
  insertListCopy(
    ownerId: string,
    list: List,
    tags: Tag[],
    records: ItemRecord[],
    preferences: ListPreferences | undefined,
    attachments: AttachmentRecord[],
  ): Promise<void>;
  attachments(listId: string): Promise<AttachmentRecord[]>;
  listPreferences(accountId: string, listId: string): Promise<ListPreferences | undefined>;
  saveListPreferences(
    accountId: string,
    listId: string,
    preferences: ListPreferences,
  ): Promise<void>;
  accountPreferences(accountId: string): Promise<AccountPreferences | undefined>;
  saveAccountPreferences(accountId: string, preferences: AccountPreferences): Promise<void>;
  listIdTaken(listId: string): Promise<boolean>;
  starterListId(accountId: string): Promise<string | undefined>;
  insertStarterList(
    accountId: string,
    list: List,
    records: ItemRecord[],
  ): Promise<"saved" | "already_made">;
  updateItem(record: ItemRecord): Promise<void>;
  tags(listId: string): Promise<Tag[]>;
  tagListId(tagId: string): Promise<string | undefined>;
  insertTag(listId: string, tag: Tag, updatedAt: string): Promise<void>;
  renameTag(listId: string, tag: Tag, updatedAt: string): Promise<void>;
  deleteTag(listId: string, tagId: string, updatedAt: string): Promise<void>;
  search(accountId: string, text: string, limit: number): Promise<SearchMatches>;
  undoAddition(
    listId: string,
    expected: Extract<BulkItems, { action: "undoAdd" }>["expected"],
    updatedAt: string,
  ): Promise<void>;
  editItems(listId: string, edits: ItemEdit[], updatedAt: string): Promise<void>;
  applyItemChanges(
    listId: string,
    changes: { updated: ItemRecord[]; deleted: string[]; updatedAt: string },
  ): Promise<void>;
  moveItem(item: Item, before: string | null): Promise<void>;
  deleteItem(listId: string, itemId: string, updatedAt: string): Promise<void>;
}

export interface ListsContext {
  store: ListStore;
  rules: ListRules;
  accountId: string;
  now(): string;
  newId(): string;
  ensureRoom(ownerId: string, bytes: number): Promise<void>;
}
