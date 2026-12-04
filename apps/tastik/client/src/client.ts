import type {
  Credentials,
  PasswordCheck,
  RequestPasswordReset,
  ResetPassword,
  Session,
  SignInResult,
  TwoFactorCode,
  TwoFactorSetup,
} from "@quintal/auth/contracts";
import type { Subscription, SubscriptionManagement } from "@quintal/subscriptions/contracts";
import type {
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

export interface TastikClient {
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
  signUp(input: Credentials): Promise<Session>;
  signIn(input: Credentials): Promise<SignInResult>;
  verifyTwoFactor(input: TwoFactorCode): Promise<Session>;
  setUpTwoFactor(input: PasswordCheck): Promise<TwoFactorSetup>;
  confirmTwoFactor(input: TwoFactorCode): Promise<Session>;
  turnOffTwoFactor(input: PasswordCheck): Promise<void>;
  requestPasswordReset(input: RequestPasswordReset): Promise<void>;
  resetPassword(input: ResetPassword): Promise<void>;
  resendVerification(): Promise<void>;
  signOut(): Promise<void>;
  signOutEverywhere(): Promise<void>;
  deleteAccount(): Promise<void>;
  session(signal?: AbortSignal): Promise<Session | null>;
  subscription(signal?: AbortSignal): Promise<Subscription>;
  subscriptionManagement(signal?: AbortSignal): Promise<SubscriptionManagement>;
}
