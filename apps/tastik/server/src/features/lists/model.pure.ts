import type {
  AccountPreferences,
  Attachment,
  BulkItems,
  Item,
  ItemEdit,
  ItemRecord,
  List,
  ListPreferences,
  ListsErrorCode,
  Member,
  Tag,
} from "@tastik/contracts";
import { CodedError } from "@quintal/api/contracts/rules";

export interface AttachmentRecord extends Attachment {
  listId: string;
  ownerId: string;
  fileKey: string;
}

export function attachmentOf({
  listId: _listId,
  ownerId: _ownerId,
  fileKey: _fileKey,
  ...attachment
}: AttachmentRecord): Attachment {
  return attachment;
}

export type ListRecord = Omit<List, "role" | "shared" | "itemCount" | "doneCount">;

export type ListAccess = Omit<List, "itemCount" | "doneCount">;

export interface RecentList {
  list: ListRecord;
  ownerId: string;
  items: Item[];
  preferences: ListPreferences | undefined;
}

export type ListReference = Pick<List, "id" | "name" | "kind" | "icon" | "color">;

export interface SearchMatches {
  lists: ListReference[];
  tags: { list: ListReference; tag: Tag }[];
  items: { list: ListReference; record: ItemRecord }[];
}

const statusFor: Record<ListsErrorCode, 400 | 402 | 403 | 404 | 409 | 413> = {
  invalid_input: 400,
  item_kind_not_allowed: 400,
  list_not_found: 404,
  item_not_found: 404,
  list_limit_reached: 409,
  item_limit_reached: 409,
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

export class ListsError extends CodedError<ListsErrorCode> {
  override name = "ListsError";
  readonly status = statusFor[this.code];
}

export type ListLimits = Record<
  "listsPerAccount" | "itemsPerList" | "tagsPerList" | "searchResults" | "collaboratorsPerList",
  number
>;

export interface ListStore {
  forV4Owner(accountId: string, listId: string | undefined, reducing: boolean): Promise<ListStore>;
  lists(accountId: string): Promise<List[]>;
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
  insertList(ownerId: string, list: ListRecord): Promise<void>;
  updateList(list: ListRecord, converted?: ItemRecord[]): Promise<void>;
  deleteList(listId: string): Promise<void>;
  deleteOwnedBy(ownerId: string): Promise<void>;
  insertItem(item: Item, before: string | null): Promise<void>;
  insertItems(listId: string, items: Item[], updatedAt: string): Promise<void>;
  itemListId(itemId: string): Promise<string | undefined>;
  itemRecords(listId: string): Promise<ItemRecord[]>;
  insertListCopy(
    ownerId: string,
    list: ListRecord,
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
    list: ListRecord,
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
  moveItem(record: ItemRecord, before: string | null): Promise<void>;
  deleteItem(listId: string, itemId: string, updatedAt: string): Promise<void>;
}

export interface ListsContext {
  store: ListStore;
  limits: ListLimits;
  accountId: string;
  now(): string;
  newId(): string;
  ensureRoom(ownerId: string, bytes: number): Promise<void>;
  isSubscribed(accountId: string): Promise<boolean>;
}
