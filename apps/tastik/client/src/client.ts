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
  Invitation,
  Invite,
  ReceivedInvitation,
  CreateDraftedList,
  ListMessage,
  ListReply,
  CreateStarterList,
  SmartAdd,
  ItemPreview,
  SmartAddResult,
  OrganizedItems,
  OrganizeItems,
  V4ActiveLists,
  V4ImportPayload,
  V4ImportReceipt,
  V4ImportResult,
  ConnectedAssistant,
  OAuthAuthorizeRequest,
  OAuthConsent,
  OAuthDecision,
  AssistantScope,
  WidgetSnapshot,
} from "@tastik/contracts";

export interface NewAttachment {
  id: string;
  name: string;
  file: Blob;
}

export interface ListWatch {
  changed(): void;
  ended(): void;
}

export interface TastikClient extends AccountClient {
  readonly newId: () => string;
  readonly mcpUrl: string;
  listLists(signal?: AbortSignal): Promise<Lists>;
  getList(listId: string, signal?: AbortSignal): Promise<ListDetail>;
  widgetSnapshot(signal?: AbortSignal): Promise<WidgetSnapshot>;
  watchList(listId: string, watch: ListWatch): () => void;
  createList(input: CreateList): Promise<List>;
  updateList(listId: string, input: UpdateList): Promise<List>;
  deleteList(listId: string): Promise<void>;
  duplicateList(listId: string, input: DuplicateList): Promise<List>;
  updateListPreferences(listId: string, input: UpdateListPreferences): Promise<ListPreferences>;
  preferences(signal?: AbortSignal): Promise<AccountPreferences>;
  updatePreferences(input: UpdateAccountPreferences): Promise<AccountPreferences>;
  createItem(listId: string, input: CreateItem, onInsert?: () => void): Promise<Item>;
  updateItem(listId: string, itemId: string, input: UpdateItem): Promise<Item>;
  moveItem(listId: string, itemId: string, input: MoveItem): Promise<ListDetail>;
  deleteItem(listId: string, itemId: string): Promise<void>;
  duplicateItem(listId: string, itemId: string, input: DuplicateItem): Promise<Item>;
  bulkItems(listId: string, input: BulkItems): Promise<ListDetail>;
  previewItems(listId: string, input: SmartAdd): Promise<ItemPreview>;
  smartAddItems(listId: string, input: SmartAdd): Promise<SmartAddResult>;
  organizeItems(listId: string, input: OrganizeItems): Promise<OrganizedItems>;
  chatList(input: ListMessage): Promise<ListReply>;
  createDraftedList(input: CreateDraftedList): Promise<ListDetail>;
  createStarterList(input: CreateStarterList): Promise<ListDetail>;
  search(text: string, signal?: AbortSignal): Promise<SearchResults>;
  createTag(listId: string, input: CreateTag): Promise<Tag>;
  renameTag(listId: string, tagId: string, input: RenameTag): Promise<Tag>;
  deleteTag(listId: string, tagId: string): Promise<void>;
  receivedInvitations(signal?: AbortSignal): Promise<ReceivedInvitation[]>;
  acceptInvitation(invitationId: string): Promise<List>;
  declineInvitation(invitationId: string): Promise<void>;
  invite(listId: string, input: Invite): Promise<Invitation>;
  pendingInvitations(listId: string, signal?: AbortSignal): Promise<Invitation[]>;
  cancelInvitation(listId: string, invitationId: string): Promise<void>;
  removeCollaborator(listId: string, accountId: string): Promise<void>;
  leaveList(listId: string): Promise<void>;
  stopSharing(listId: string): Promise<void>;
  addAttachment(listId: string, itemId: string, input: NewAttachment): Promise<Attachment>;
  attachmentFile(
    listId: string,
    itemId: string,
    attachmentId: string,
    signal?: AbortSignal,
  ): Promise<Blob>;
  attachmentThumbnail(
    listId: string,
    itemId: string,
    attachmentId: string,
    signal?: AbortSignal,
  ): Promise<Blob>;
  deleteAttachment(listId: string, itemId: string, attachmentId: string): Promise<void>;
  subscription(signal?: AbortSignal): Promise<Subscription>;
  subscriptionManagement(signal?: AbortSignal): Promise<SubscriptionManagement>;
  v4ActiveLists(signal?: AbortSignal): Promise<V4ActiveLists | null>;
  setV4ActiveLists(input: V4ActiveLists): Promise<V4ActiveLists>;
  v4ImportReceipt(signal?: AbortSignal): Promise<V4ImportReceipt | null>;
  importV4Data(input: V4ImportPayload): Promise<V4ImportResult>;
  oauthConsentDetails(request: OAuthAuthorizeRequest, signal?: AbortSignal): Promise<OAuthConsent>;
  approveOAuthConsent(
    request: OAuthAuthorizeRequest,
    scope: AssistantScope,
  ): Promise<OAuthDecision>;
  denyOAuthConsent(request: OAuthAuthorizeRequest): Promise<OAuthDecision>;
  listAssistants(signal?: AbortSignal): Promise<ConnectedAssistant[]>;
  disconnectAssistant(assistantId: string): Promise<void>;
}
