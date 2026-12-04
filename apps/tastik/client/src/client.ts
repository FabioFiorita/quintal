import type { AccountClient } from "@quintal/auth/client";
import type { Subscription, SubscriptionManagement } from "@quintal/subscriptions/contracts";
import type {
  Attachment,
  CreateItem,
  CreateList,
  Item,
  List,
  ListDetail,
  Lists,
  MoveItem,
  UpdateItem,
  UpdateList,
  AccountPreferences,
  BulkItems,
  SearchResults,
  CreateTag,
  RenameTag,
  Tag,
  DuplicateItem,
  DuplicateList,
  ListPreferences,
  UpdateAccountPreferences,
  UpdateListPreferences,
} from "@tastik/contracts";

export interface NewAttachment {
  id: string;
  name: string;
  file: Blob;
}

export interface TastikClient extends AccountClient {
  readonly newId: () => string;
  listLists(signal?: AbortSignal): Promise<Lists>;
  getList(listId: string, signal?: AbortSignal): Promise<ListDetail>;
  createList(input: CreateList): Promise<List>;
  updateList(listId: string, input: UpdateList): Promise<List>;
  deleteList(listId: string): Promise<void>;
  duplicateList(listId: string, input: DuplicateList): Promise<List>;
  updateListPreferences(listId: string, input: UpdateListPreferences): Promise<ListPreferences>;
  preferences(signal?: AbortSignal): Promise<AccountPreferences>;
  updatePreferences(input: UpdateAccountPreferences): Promise<AccountPreferences>;
  createItem(listId: string, input: CreateItem): Promise<Item>;
  updateItem(listId: string, itemId: string, input: UpdateItem): Promise<Item>;
  moveItem(listId: string, itemId: string, input: MoveItem): Promise<ListDetail>;
  deleteItem(listId: string, itemId: string): Promise<void>;
  duplicateItem(listId: string, itemId: string, input: DuplicateItem): Promise<Item>;
  bulkItems(listId: string, input: BulkItems): Promise<ListDetail>;
  search(text: string, signal?: AbortSignal): Promise<SearchResults>;
  createTag(listId: string, input: CreateTag): Promise<Tag>;
  renameTag(listId: string, tagId: string, input: RenameTag): Promise<Tag>;
  deleteTag(listId: string, tagId: string): Promise<void>;
  addAttachment(listId: string, itemId: string, input: NewAttachment): Promise<Attachment>;
  attachmentFile(
    listId: string,
    itemId: string,
    attachmentId: string,
    signal?: AbortSignal,
  ): Promise<Blob>;
  deleteAttachment(listId: string, itemId: string, attachmentId: string): Promise<void>;
  subscription(signal?: AbortSignal): Promise<Subscription>;
  subscriptionManagement(signal?: AbortSignal): Promise<SubscriptionManagement>;
}
