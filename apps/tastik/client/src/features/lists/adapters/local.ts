import {
  hasThumbnail,
  attachmentNameSchema,
  attachmentSchema,
  attachmentTypeSchema,
  type Attachment,
  accountPreferencesSchema,
  createItemSchema,
  createListSchema,
  describedListAnswerSchema,
  describeListSchema,
  createStarterListSchema,
  type CreateStarterList,
  itemFromDraft,
  smartAddAnswerSchema,
  previewDrafts,
  itemPreviewSchema,
  smartAddResultSchema,
  smartAddSchema,
  type DescribeList,
  type NewItem,
  type SmartAdd,
  bulkItemsSchema,
  searchQuerySchema,
  searchResultsSchema,
  searchText,
  type SearchResult,
  createTagSchema,
  renameTagSchema,
  tagSchema,
  duplicateItemSchema,
  duplicateListSchema,
  invitationSchema,
  invitationsSchema,
  inviteSchema,
  listPreferencesSchema,
  newAccountPreferences,
  listSettingsFor,
  changesListAppearance,
  newListDefaults,
  newListPreferences,
  receivedInvitationsSchema,
  updateAccountPreferencesSchema,
  updateListPreferencesSchema,
  itemSchema,
  limits,
  listDetailSchema,
  listSchema,
  listsSchema,
  moveItemSchema,
  updateItemSchema,
  updateListSchema,
  type ApiErrorCode,
  type AccountPreferences,
  type CreateItem,
  type CreateList,
  type BulkItems,
  type CreateTag,
  type RenameTag,
  type Tag,
  type DuplicateItem,
  type DuplicateList,
  type Invitation,
  type Invite,
  type ListPreferences,
  type Member,
  type UpdateAccountPreferences,
  type UpdateListPreferences,
  type Item,
  type List,
  type ListDetail,
  type MoveItem,
  type UpdateItem,
  type UpdateList,
  normalizeV4Import,
  eligibleV4Import,
  isV4FreeKind,
  v4ActiveListsSchema,
  v4FreeLimits,
  v4InitialLists,
  type V4ActiveLists,
  v4ImportPayloadSchema,
  v4ImportReceiptSchema,
  v4ImportResultSchema,
  type V4ImportPayload,
  type V4ImportReceipt,
  connectedAssistantsSchema,
  oauthAuthorizeRequestSchema,
  oauthConsentSchema,
  oauthDecisionSchema,
  redirectHost,
  requestedScope,
  type AssistantScope,
  type ConnectedAssistant,
  type OAuthAuthorizeRequest,
  widgetLimits,
  widgetList,
  widgetSnapshotSchema,
} from "@tastik/contracts";
import type { z } from "zod";
import { monthlyResetAt, usageMonth } from "@quintal/ai/contracts";
import type { ListWatch, NewAttachment, TastikClient } from "../../../client.ts";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import { localAccount, type LocalAccountOptions } from "@quintal/auth/client/local";
import { tastikAccount } from "../../account/setup.ts";

import {
  localSubscription,
  type LocalSubscriptionOptions,
} from "@quintal/subscriptions/client/local";
import {
  bulkChanged,
  convertedRecord,
  counted,
  fieldsOutsideKind,
  isEdit,
  itemOf,
  moved,
  newItem,
  recordOf,
  withChanges,
  type ItemRecord,
} from "../items.ts";

export interface TastikClientSources {
  now(): string;
  newId(): string;
  limits?: {
    listsPerAccount: number;
    itemsPerList: number;
    tagsPerList: number;
    searchResults: number;
    collaboratorsPerList?: number;
    attachmentBytes?: number;
    storageBytes?: number;
    aiRequestsPerMonth?: number;
  };
}

export interface ListSeed extends Omit<CreateList, "id"> {
  readonly items?: readonly Omit<CreateItem, "id">[];
}

interface Person {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly emailVerified: boolean;
}

type StoredAttachment = Attachment & { readonly fileKey: string };

type StoredList = Omit<
  ListDetail,
  | "itemCount"
  | "doneCount"
  | "items"
  | "tags"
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
  readonly tags: readonly Tag[];
  readonly attachments: readonly StoredAttachment[];
  readonly preferences: Readonly<Record<string, ListPreferences>>;
};

interface ListWatcher {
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
    v4Imports: new Map(),
    newAccountId: () => `local-${(accounts += 1)}`,
  };
}

export interface LocalTastikClientOptions
  extends Partial<TastikClientSources>, LocalAccountOptions, LocalSubscriptionOptions {
  readonly lists?: readonly ListSeed[];
  readonly world?: LocalTastikWorld;
}

type Operation = keyof TastikClient;

function fail(status: number, error: Exclude<ApiErrorCode, "ai_limit_reached">): never {
  throw new TastikApiError(status, { error });
}

function stopIfAborted(signal: AbortSignal | undefined) {
  if (signal?.aborted) throw signal.reason ?? new Error("The request was aborted.");
}

function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) fail(400, "invalid_input");
  return result.data;
}

function checked<Schema extends z.ZodType>(schema: Schema, value: unknown): z.output<Schema> {
  const result = schema.safeParse(value);
  if (!result.success) throw new TastikContractError(200, result.error);
  return result.data;
}

function localId() {
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) =>
    (Number(digit) ^ (Math.floor(Math.random() * 16) >> (Number(digit) / 4))).toString(16),
  );
}

function emailKey(email: string) {
  return email.trim().toLowerCase();
}

function canOpen(list: StoredList, accountId: string) {
  return list.owner === accountId || list.editors.some((editor) => editor.id === accountId);
}

const localOrigin = "http://tastik.local";
const mcpUrl = `${localOrigin}/api/mcp`;

export function createLocalTastikClient(options: LocalTastikClientOptions = {}) {
  const now = () => options.now?.() ?? new Date().toISOString();
  const newId = () => options.newId?.() ?? localId();
  const { listsPerAccount, itemsPerList } = options.limits ?? limits;
  const tagsPerList = options.limits?.tagsPerList ?? limits.tagsPerList;
  const searchResults = options.limits?.searchResults ?? limits.searchResults;
  const collaboratorsPerList = options.limits?.collaboratorsPerList ?? limits.collaboratorsPerList;
  const attachmentBytes = options.limits?.attachmentBytes ?? limits.attachmentBytes;
  const storageBytes = options.limits?.storageBytes ?? limits.storageBytes;
  const aiRequestsPerMonth = options.limits?.aiRequestsPerMonth ?? limits.aiRequestsPerMonth;
  const world = options.world ?? createLocalTastikWorld();
  const preferencesByAccount = new Map<string, AccountPreferences>();
  const assistantClients = new Map<string, { name: string | null; redirectUri: string }>();
  const assistantsByAccount = new Map<string, (ConnectedAssistant & { clientId: string })[]>();
  const nextCall = new Map<Operation, () => Promise<void>>();

  function setNext(operation: Operation, action: () => Promise<void>) {
    if (nextCall.has(operation)) throw new Error(`A ${operation} control is already queued.`);
    nextCall.set(operation, action);
  }

  async function runNext(operation: Operation) {
    const action = nextCall.get(operation);
    nextCall.delete(operation);
    await action?.();
  }

  const account = localAccount(
    { ...options, newAccountId: options.newAccountId ?? world.newAccountId },
    { ...tastikAccount, origin: localOrigin },
    runNext,
  );
  const subscription = localSubscription(options, {
    refused: (status, error) => new TastikApiError(status, { error }),
    runNext,
    requireAccount: () => account.requireAccount(),
  });

  function signedIn(): Person {
    const person = account.signedInAccount();
    world.people.set(person.id, person);
    world.subscribed.set(person.id, subscription.active);
    return person;
  }

  async function begin(operation: Operation) {
    await runNext(operation);
    return signedIn();
  }

  async function beginSubscribed(operation: Operation) {
    await runNext(operation);
    const person = signedIn();
    subscription.requireSubscription();
    return person;
  }

  function v4Selection(accountId: string) {
    const imported = world.v4Imports.get(accountId);
    return imported && eligibleV4Import(imported.receipt) ? imported : null;
  }

  function v4ItemCount(listIds: readonly string[]) {
    return world.lists.reduce(
      (sum, list) => sum + (listIds.includes(list.id) ? list.records.length : 0),
      0,
    );
  }

  function deselect(list: StoredList) {
    const selected = v4Selection(list.owner);
    if (selected) selected.listIds = selected.listIds.filter((id) => id !== list.id);
  }

  async function beginListChange(
    operation: Operation,
    listId: string,
    access: "edit" | "reduce" | "paid" = "edit",
  ) {
    const person = await begin(operation);
    const refusal = changeRefusal(person, findList(person, listId), access);
    if (refusal) fail(402, refusal);
    return person;
  }

  function changeRefusal(me: Person, list: StoredList, access: "edit" | "reduce" | "paid") {
    if (world.subscribed.get(list.owner)?.() !== false) return undefined;
    if (list.owner !== me.id) return "owner_subscription_required";
    const active = v4Selection(me.id);
    if (access === "paid" || !active?.listIds.includes(list.id) || !isV4FreeKind(list.kind)) {
      return "subscription_required";
    }
    const over =
      list.tags.length > v4FreeLimits.tags || v4ItemCount(active.listIds) > v4FreeLimits.items;
    return access !== "reduce" && over ? "subscription_required" : undefined;
  }

  function requireItemRoom(me: Person, list: StoredList) {
    if (list.owner === me.id && !subscription.active()) {
      const active = v4Selection(me.id);
      if (active && v4ItemCount(active.listIds) >= v4FreeLimits.items) {
        fail(402, "subscription_required");
      }
    }
    if (list.records.length >= itemsPerList) fail(409, "item_limit_reached");
  }

  function assistantRequest(input: OAuthAuthorizeRequest) {
    const request = parse(oauthAuthorizeRequestSchema, input);
    const client = assistantClients.get(request.client_id);
    const resource = mcpUrl;
    if (
      client?.redirectUri !== request.redirect_uri ||
      (request.resource !== undefined && request.resource !== resource)
    ) {
      fail(400, "oauth_request_invalid");
    }
    return { request, client };
  }

  function assistantAnswer(request: OAuthAuthorizeRequest, values: Record<string, string>) {
    const url = new URL(request.redirect_uri);
    for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value);
    if (request.state !== undefined) url.searchParams.set("state", request.state);
    url.searchParams.set("iss", localOrigin);
    return checked(oauthDecisionSchema, { redirectTo: url.toString() });
  }

  function personOf(accountId: string): Person {
    return (
      world.people.get(accountId) ?? { id: accountId, email: "", name: "", emailVerified: false }
    );
  }

  function visibleTo(me: Person) {
    return world.lists.filter((list) => canOpen(list, me.id));
  }

  function findList(me: Person, listId: string) {
    const list = world.lists.find((entry) => entry.id === listId);
    return list && canOpen(list, me.id) ? list : fail(404, "list_not_found");
  }

  function ownersList(me: Person, listId: string) {
    const list = findList(me, listId);
    return list.owner === me.id ? list : fail(403, "forbidden");
  }

  function findItem(list: StoredList, itemId: string) {
    const record = list.records.find((entry) => entry.id === itemId);
    return record ? itemOf(record) : fail(404, "item_not_found");
  }

  function liveAttachments(list: StoredList) {
    return list.attachments.filter(({ itemId }) =>
      list.records.some((record) => record.id === itemId),
    );
  }

  function storageUsed(ownerId: string) {
    return world.lists
      .filter((list) => list.owner === ownerId)
      .flatMap(liveAttachments)
      .reduce((total, { size }) => total + size, 0);
  }

  function ensureRoom(ownerId: string, bytes: number) {
    if (bytes > 0 && storageUsed(ownerId) + bytes > storageBytes) {
      fail(409, "storage_limit_exceeded");
    }
  }

  function attachmentOf({ fileKey: _fileKey, ...attachment }: StoredAttachment): Attachment {
    return attachment;
  }

  function findAttachment(list: StoredList, itemId: string, attachmentId: string) {
    findItem(list, itemId);
    return (
      liveAttachments(list).find(
        (attachment) => attachment.id === attachmentId && attachment.itemId === itemId,
      ) ?? fail(404, "attachment_not_found")
    );
  }

  function members(list: StoredList): Member[] {
    const member = (id: string, role: Member["role"]) => {
      const { email, name } = personOf(id);
      return { id, email, name, role };
    };
    return [
      member(list.owner, "owner"),
      ...list.editors.map((editor) => member(editor.id, "editor")),
    ];
  }

  function detail(me: Person, list: StoredList): ListDetail {
    const {
      records,
      tags,
      attachments: _attachments,
      preferences: chosen,
      owner,
      editors,
      invitations,
      ...settings
    } = list;
    return counted({
      ...settings,
      role: owner === me.id ? "owner" : "editor",
      shared: editors.length > 0 || invitations.length > 0,
      attachments: liveAttachments(list).map(attachmentOf),
      items: records.map(itemOf),
      tags: [...tags].sort((a, b) =>
        a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase()),
      ),
      preferences: chosen[me.id] ?? newListPreferences,
      members: members(list),
      itemCount: 0,
      doneCount: 0,
    });
  }

  function summary(me: Person, list: StoredList): List {
    const {
      items: _items,
      tags: _tags,
      attachments: _attachments,
      preferences: _preferences,
      members: _members,
      ...rest
    } = detail(me, list);
    return rest;
  }

  function withItems(list: StoredList, items: readonly Item[], updatedAt: string): StoredList {
    const previous = new Map(list.records.map((record) => [record.id, record]));
    return {
      ...list,
      updatedAt,
      records: items.map((item) => recordOf(item, previous.get(item.id))),
    };
  }

  function changed(listId: string) {
    for (const watcher of world.watchers) {
      if (watcher.listId === listId) queueMicrotask(() => watcher.watch.changed());
    }
  }

  function removedFrom(listId: string, accountIds: readonly string[]) {
    for (const watcher of world.watchers) {
      if (watcher.listId !== listId || !accountIds.includes(watcher.accountId)) continue;
      world.watchers.delete(watcher);
      queueMicrotask(() => {
        watcher.watch.ended();
        watcher.watch.changed();
      });
    }
  }

  function replaceList(next: StoredList) {
    world.lists = world.lists.map((list) => (list.id === next.id ? next : list));
    changed(next.id);
  }

  function ownedCount(me: Person) {
    return world.lists.filter((list) => list.owner === me.id).length;
  }

  function createList(me: Person, input: CreateList): List {
    const { id, name, kind, icon, color, hideCheckboxes, showTotal } = parse(
      createListSchema,
      input,
    );
    if (ownedCount(me) >= listsPerAccount) fail(409, "list_limit_reached");
    if (world.lists.some((list) => list.id === id)) fail(409, "id_taken");
    const createdAt = now();
    const list: StoredList = {
      id,
      name,
      kind,
      icon: icon ?? newListDefaults.icon,
      color: color ?? newListDefaults.color,
      hideCheckboxes: hideCheckboxes ?? newListDefaults.hideCheckboxes,
      showTotal: showTotal ?? listSettingsFor(kind).showsTotalWhenNew,
      createdAt,
      updatedAt: createdAt,
      owner: me.id,
      editors: [],
      invitations: [],
      records: [],
      tags: [],
      attachments: [],
      preferences: {},
    };
    world.lists = [list, ...world.lists];
    return checked(listSchema, summary(me, list));
  }

  function requireTag(list: StoredList, tagId: string | null | undefined) {
    if (tagId === undefined || tagId === null) return;
    if (!list.tags.some((tag) => tag.id === tagId)) fail(404, "tag_not_found");
  }

  function sameName(a: string, b: string) {
    return a.toLocaleLowerCase() === b.toLocaleLowerCase();
  }

  function replayedAdd(list: StoredList, itemId: string) {
    const owner = world.lists.find((entry) => entry.records.some((record) => record.id === itemId));
    if (!owner) return undefined;
    if (owner.id !== list.id) fail(409, "id_taken");
    return findItem(list, itemId);
  }

  function kindIn(listKind: List["kind"], requested: Item["kind"] | undefined, fields: UpdateItem) {
    const kind = requested ?? (listKind === "multi" ? "simple" : listKind);
    if (listKind !== "multi" && kind !== listKind) fail(400, "item_kind_not_allowed");
    if (fieldsOutsideKind(kind, fields).length > 0) fail(400, "invalid_input");
    return kind;
  }

  function createItem(me: Person, listId: string, input: CreateItem, onInsert?: () => void): Item {
    const list = findList(me, listId);
    const { id, kind: requested, name, ...fields } = parse(createItemSchema, input);
    const kind = kindIn(list.kind, requested, fields);
    requireTag(list, fields.tagId);
    const replayed = replayedAdd(list, id);
    if (replayed) return checked(itemSchema, replayed);
    requireItemRoom(me, list);
    const createdAt = now();
    const created = newItem(list, { id, kind, name, ...fields }, createdAt, me.id);
    replaceList({ ...list, updatedAt: createdAt, records: [...list.records, recordOf(created)] });
    onInsert?.();
    return checked(itemSchema, created);
  }

  function generate<Output>(me: Person, schema: z.ZodType<Output>): Output | undefined {
    const today = now();
    const usage = JSON.stringify([me.id, usageMonth(today)]);
    const used = world.ai.used.get(usage) ?? 0;
    if (used >= aiRequestsPerMonth) {
      throw new TastikApiError(429, { error: "ai_limit_reached", resetsAt: monthlyResetAt(today) });
    }
    if (world.ai.unreachable || world.ai.answers.length === 0) return undefined;
    const answer = schema.safeParse(world.ai.answers.shift());
    if (!answer.success) return undefined;
    world.ai.used.set(usage, used + 1);
    return answer.data;
  }

  async function propose(
    operation: "previewItems" | "smartAddItems",
    listId: string,
    input: SmartAdd,
  ) {
    const me = await beginListChange(operation, listId, "paid");
    subscription.requireSubscription();
    const list = findList(me, listId);
    const { note } = parse(smartAddSchema, input);
    if (list.records.length >= itemsPerList) fail(409, "item_limit_reached");
    const answer = generate(me, smartAddAnswerSchema);
    const preview = previewDrafts(
      list.kind,
      note,
      answer?.items,
      (name) => list.tags.find((tag) => sameName(tag.name, name))?.id,
    );
    return { me, list, preview: checked(itemPreviewSchema, preview) };
  }

  function withNewItems(me: Person, list: StoredList, items: readonly NewItem[]) {
    if (list.records.length + items.length > itemsPerList) fail(409, "item_limit_reached");
    const createdAt = now();
    const created = items.map((item) => newItem(list, { id: newId(), ...item }, createdAt, me.id));
    const next = {
      ...list,
      updatedAt: createdAt,
      records: [...list.records, ...created.map((item) => recordOf(item))],
    };
    return { next, created };
  }

  function invitationFor(me: Person, invitationId: string) {
    const list = world.lists.find((entry) =>
      entry.invitations.some(
        (invitation) => invitation.id === invitationId && invitation.email === emailKey(me.email),
      ),
    );
    return list ?? fail(404, "invitation_not_found");
  }

  function withoutInvitation(list: StoredList, invitationId: string): StoredList {
    return {
      ...list,
      invitations: list.invitations.filter((invitation) => invitation.id !== invitationId),
    };
  }

  function withoutEditors(list: StoredList, leaving: (accountId: string) => boolean) {
    const preferences = Object.fromEntries(
      Object.entries(list.preferences).filter(([accountId]) => !leaving(accountId)),
    );
    return { ...list, editors: list.editors.filter((editor) => !leaving(editor.id)), preferences };
  }

  const seedOwner = account.accountFor(options.account ?? "you@example.com");
  if (seedOwner) world.people.set(seedOwner.id, seedOwner);
  if (seedOwner && options.lists?.length) {
    const owner = seedOwner;
    for (const seed of [...options.lists].reverse()) {
      const { items = [], ...input } = seed;
      const list = createList(owner, { id: newId(), ...input });
      for (const item of items) createItem(owner, list.id, { id: newId(), ...item });
    }
  }

  return {
    newId,
    mcpUrl,
    ai: world.ai,
    ...account.methods,
    ...subscription.methods,
    async changeName(input: Parameters<TastikClient["changeName"]>[0]) {
      const session = await account.methods.changeName(input);
      signedIn();
      return session;
    },
    async deleteAccount() {
      const me = signedIn();
      await account.methods.deleteAccount();
      const deleted = world.lists.filter((list) => list.owner === me.id);
      world.lists = world.lists
        .filter((list) => list.owner !== me.id)
        .map((list) => ({
          ...withoutEditors(list, (accountId) => accountId === me.id),
          records: list.records.map((record) =>
            record.addedBy === me.id ? { ...record, addedBy: null } : record,
          ),
        }));
      const kept = new Set(
        world.lists.flatMap((list) => list.attachments.map(({ fileKey }) => fileKey)),
      );
      for (const { fileKey } of deleted.flatMap((list) => list.attachments)) {
        if (!kept.has(fileKey)) world.files.delete(fileKey);
      }
      world.people.delete(me.id);
      world.starterLists.delete(me.id);
      preferencesByAccount.delete(me.id);
      world.v4Imports.delete(me.id);
      assistantsByAccount.delete(me.id);
      for (const usage of world.ai.used.keys()) {
        if (usage.startsWith(JSON.stringify([me.id]).slice(0, -1))) world.ai.used.delete(usage);
      }
    },
    lastEmail: account.lastEmail,
    anotherDevice: account.anotherDevice,
    openLink: async (link: string) => {
      await account.openLink(link);
    },
    subscribe: subscription.subscribe,
    lapse: subscription.lapse,
    forgetStarterList() {
      world.starterLists.delete(signedIn().id);
    },
    holdNext(operation: Operation) {
      let resolve = () => {};
      const promise = new Promise<void>((done) => {
        resolve = done;
      });
      setNext(operation, () => promise);
      return resolve;
    },
    failNext(operation: Operation, error: Error) {
      setNext(operation, () => Promise.reject(error));
    },
    registerAssistant(input: { clientName: string | null; redirectUri: string }) {
      const clientId = newId();
      assistantClients.set(clientId, { name: input.clientName, redirectUri: input.redirectUri });
      return clientId;
    },
    async oauthConsentDetails(input: OAuthAuthorizeRequest, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("oauthConsentDetails");
      stopIfAborted(signal);
      const { request, client } = assistantRequest(input);
      return checked(oauthConsentSchema, {
        clientName: client.name,
        redirectHost: redirectHost(request.redirect_uri),
        requestedScope: requestedScope(request.scope),
      });
    },
    async approveOAuthConsent(input: OAuthAuthorizeRequest, scope: AssistantScope) {
      const me = await begin("approveOAuthConsent");
      const { request, client } = assistantRequest(input);
      const others = (assistantsByAccount.get(me.id) ?? []).filter(
        (assistant) => assistant.clientId !== request.client_id,
      );
      const connected = {
        id: newId(),
        clientId: request.client_id,
        clientName: client.name,
        scope,
        connectedAt: now(),
        lastUsedAt: null,
      };
      assistantsByAccount.set(me.id, [connected, ...others]);
      return assistantAnswer(request, { code: newId() });
    },
    async denyOAuthConsent(input: OAuthAuthorizeRequest) {
      await begin("denyOAuthConsent");
      const { request } = assistantRequest(input);
      return assistantAnswer(request, { error: "access_denied" });
    },
    async listAssistants(signal?: AbortSignal) {
      stopIfAborted(signal);
      const me = await begin("listAssistants");
      stopIfAborted(signal);
      return checked(
        connectedAssistantsSchema,
        (assistantsByAccount.get(me.id) ?? []).map(({ clientId: _clientId, ...shown }) => shown),
      );
    },
    async disconnectAssistant(assistantId: string) {
      const me = await begin("disconnectAssistant");
      const connected = assistantsByAccount.get(me.id) ?? [];
      if (!connected.some((assistant) => assistant.id === assistantId)) {
        fail(404, "assistant_not_found");
      }
      assistantsByAccount.set(
        me.id,
        connected.filter((assistant) => assistant.id !== assistantId),
      );
    },
    async v4ImportReceipt(signal?: AbortSignal) {
      stopIfAborted(signal);
      const me = await begin("v4ImportReceipt");
      stopIfAborted(signal);
      const receipt = world.v4Imports.get(me.id)?.receipt;
      return receipt ? checked(v4ImportReceiptSchema, receipt) : null;
    },
    async v4ActiveLists(signal?: AbortSignal) {
      stopIfAborted(signal);
      const me = await begin("v4ActiveLists");
      stopIfAborted(signal);
      const selected = v4Selection(me.id);
      return selected ? checked(v4ActiveListsSchema, { listIds: selected.listIds }) : null;
    },
    async setV4ActiveLists(input: V4ActiveLists) {
      const me = await begin("setV4ActiveLists");
      const { listIds } = parse(v4ActiveListsSchema, input);
      const selected = v4Selection(me.id);
      if (!selected) fail(402, "subscription_required");
      for (const id of listIds) {
        const owned = world.lists.find((list) => list.owner === me.id && list.id === id);
        if (!owned || !isV4FreeKind(owned.kind)) fail(400, "invalid_input");
      }
      selected.listIds = listIds;
      return checked(v4ActiveListsSchema, { listIds });
    },
    async importV4Data(input: V4ImportPayload) {
      const me = await begin("importV4Data");
      const plan = normalizeV4Import(parse(v4ImportPayloadSchema, input));
      const first = world.v4Imports.get(me.id)?.receipt;
      if (first) return checked(v4ImportResultSchema, { ...first, alreadyImported: true });
      if (ownedCount(me) + plan.lists.length > listsPerAccount) fail(409, "list_limit_reached");
      const imported = plan.lists.map(({ preferences, tags: names, items, ...settings }) => {
        const id = newId();
        const tags = names.map((name) => ({ id: newId(), name }));
        const records = items.map(({ tag, ...item }) =>
          recordOf({
            ...item,
            id: newId(),
            listId: id,
            tagId: tag === null ? null : (tags[tag]?.id ?? null),
            addedBy: me.id,
            version: 1,
          }),
        );
        const list: StoredList = {
          ...settings,
          id,
          owner: me.id,
          editors: [],
          invitations: [],
          attachments: [],
          preferences: { [me.id]: preferences },
          tags,
          records,
        };
        return list;
      });
      const receipt = { importedAt: now(), ...plan.counts };
      world.v4Imports.set(me.id, { receipt, listIds: v4InitialLists(imported) });
      world.lists = [...imported.reverse(), ...world.lists];
      return checked(v4ImportResultSchema, { ...receipt, alreadyImported: false });
    },
    async listLists(signal?: AbortSignal) {
      stopIfAborted(signal);
      const me = await begin("listLists");
      stopIfAborted(signal);
      const newest = visibleTo(me).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return checked(
        listsSchema,
        newest.map((list) => summary(me, list)),
      );
    },
    async getList(listId: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      const me = await begin("getList");
      stopIfAborted(signal);
      return checked(listDetailSchema, detail(me, findList(me, listId)));
    },
    async widgetSnapshot(signal?: AbortSignal) {
      stopIfAborted(signal);
      const me = await begin("widgetSnapshot");
      stopIfAborted(signal);
      const newest = visibleTo(me).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return checked(widgetSnapshotSchema, {
        lists: newest.slice(0, widgetLimits.lists).map((list) => {
          const { items, preferences } = detail(me, list);
          return widgetList(
            list,
            items,
            preferences,
            changeRefusal(me, list, "edit") !== undefined,
          );
        }),
      });
    },
    watchList(listId: string, watch: ListWatch) {
      let stopped = false;
      let watcher: ListWatcher | undefined;
      void begin("watchList").then(
        (me) => {
          if (stopped) return;
          const list = world.lists.find((entry) => entry.id === listId);
          if (!list || !canOpen(list, me.id)) return watch.ended();
          watcher = { listId, accountId: me.id, watch };
          world.watchers.add(watcher);
          watch.changed();
        },
        () => {
          if (!stopped) watch.ended();
        },
      );
      return () => {
        stopped = true;
        if (watcher) world.watchers.delete(watcher);
      };
    },
    async createList(input: CreateList) {
      const me = await begin("createList");
      if (subscription.active()) return createList(me, input);
      const selected = v4Selection(me.id);
      if (
        !selected ||
        !isV4FreeKind(input.kind) ||
        changesListAppearance(input) ||
        selected.listIds.length >= v4FreeLimits.lists ||
        v4ItemCount(selected.listIds) > v4FreeLimits.items
      ) {
        fail(402, "subscription_required");
      }
      const list = createList(me, input);
      selected.listIds.push(list.id);
      return list;
    },
    async updateList(listId: string, input: UpdateList) {
      const me = await beginListChange("updateList", listId);
      const list = ownersList(me, listId);
      const changes = parse(updateListSchema, input);
      if (changesListAppearance(changes, list)) subscription.requireSubscription();
      const updatedAt = now();
      const kind = changes.kind ?? list.kind;
      if (!isV4FreeKind(kind)) {
        subscription.requireSubscription();
        deselect(list);
      }
      const records =
        kind === list.kind || kind === "multi"
          ? list.records
          : list.records.map((record) =>
              record.kind === kind ? record : { ...convertedRecord(record, kind), updatedAt },
            );
      const defined = Object.fromEntries(
        Object.entries(changes).filter(([, value]) => value !== undefined),
      );
      const next = { ...list, ...defined, kind, records, updatedAt };
      replaceList(next);
      return checked(listSchema, summary(me, next));
    },
    async duplicateList(listId: string, input: DuplicateList) {
      const me = await beginSubscribed("duplicateList");
      const source = findList(me, listId);
      const { id, name } = parse(duplicateListSchema, input);
      if (ownedCount(me) >= listsPerAccount) fail(409, "list_limit_reached");
      if (world.lists.some((list) => list.id === id)) fail(409, "id_taken");
      const createdAt = now();
      const tagIds = new Map(source.tags.map((tag) => [tag.id, newId()]));
      const itemIds = new Map(source.records.map((record) => [record.id, newId()]));
      const copiedFiles = liveAttachments(source);
      ensureRoom(
        me.id,
        copiedFiles.reduce((total, { size }) => total + size, 0),
      );
      const chosen = source.preferences[me.id];
      const copy: StoredList = {
        ...source,
        id,
        name,
        createdAt,
        updatedAt: createdAt,
        owner: me.id,
        editors: [],
        invitations: [],
        preferences: chosen ? { [me.id]: chosen } : {},
        tags: source.tags.map((tag) => ({ ...tag, id: tagIds.get(tag.id)! })),
        records: source.records.map((record) => ({
          ...record,
          id: itemIds.get(record.id)!,
          listId: id,
          addedBy: null,
          tagId: record.tagId === null ? null : (tagIds.get(record.tagId) ?? null),
        })),
        attachments: copiedFiles.map((attachment) => ({
          ...attachment,
          id: newId(),
          itemId: itemIds.get(attachment.itemId)!,
          addedBy: me.id,
          createdAt,
        })),
      };
      world.lists = [copy, ...world.lists];
      return checked(listSchema, summary(me, copy));
    },
    async updateListPreferences(listId: string, input: UpdateListPreferences) {
      const me = await begin("updateListPreferences");
      const list = findList(me, listId);
      const changes = parse(updateListPreferencesSchema, input);
      const next = { ...(list.preferences[me.id] ?? newListPreferences), ...changes };
      replaceList({ ...list, preferences: { ...list.preferences, [me.id]: next } });
      return checked(listPreferencesSchema, next);
    },
    async preferences(signal?: AbortSignal) {
      stopIfAborted(signal);
      const me = await begin("preferences");
      return checked(
        accountPreferencesSchema,
        preferencesByAccount.get(me.id) ?? newAccountPreferences,
      );
    },
    async updatePreferences(input: UpdateAccountPreferences) {
      const me = await begin("updatePreferences");
      const next = {
        ...(preferencesByAccount.get(me.id) ?? newAccountPreferences),
        ...parse(updateAccountPreferencesSchema, input),
      };
      preferencesByAccount.set(me.id, next);
      return checked(accountPreferencesSchema, next);
    },
    async deleteList(listId: string) {
      const me = await beginListChange("deleteList", listId, "reduce");
      deselect(ownersList(me, listId));
      world.lists = world.lists.filter((list) => list.id !== listId);
      changed(listId);
    },
    async createItem(listId: string, input: CreateItem, onInsert?: () => void) {
      const me = await beginListChange("createItem", listId);
      return createItem(me, listId, input, onInsert);
    },
    async updateItem(listId: string, itemId: string, input: UpdateItem) {
      const me = await beginListChange("updateItem", listId);
      const list = findList(me, listId);
      const record = list.records.find((entry) => entry.id === itemId);
      if (!record) fail(404, "item_not_found");
      const changes = parse(updateItemSchema, input);
      const edits = isEdit(changes);
      if (edits && changes.version === undefined) fail(400, "invalid_input");
      if (edits && changes.version !== record.version) fail(409, "item_changed");
      requireTag(list, changes.tagId);
      const changingKind = changes.kind !== undefined && changes.kind !== record.kind;
      if (changingKind && list.kind !== "multi") fail(400, "item_kind_not_allowed");
      const base = changingKind ? convertedRecord(record, changes.kind!) : record;
      const item = itemOf(base);
      if (fieldsOutsideKind(item.kind, changes).length > 0) fail(400, "invalid_input");
      const updatedAt = now();
      const converted = { ...withChanges(item, changes), updatedAt };
      replaceList({
        ...list,
        updatedAt,
        records: list.records.map((entry) =>
          entry.id === itemId ? recordOf(converted, base) : entry,
        ),
      });
      return checked(itemSchema, converted);
    },
    async moveItem(listId: string, itemId: string, input: MoveItem) {
      const me = await beginListChange("moveItem", listId);
      const list = findList(me, listId);
      const item = findItem(list, itemId);
      const move = parse(moveItemSchema, input);
      if (move.stage !== undefined && item.kind !== "kanban") fail(400, "invalid_input");
      if (move.before === itemId) fail(400, "invalid_input");
      if (move.before !== null) findItem(list, move.before);
      const updatedAt = now();
      const items = moved(detail(me, list).items, itemId, move).map((entry) =>
        entry.id === itemId ? { ...entry, updatedAt } : entry,
      );
      const next = withItems(list, items, updatedAt);
      replaceList(next);
      return checked(listDetailSchema, detail(me, next));
    },
    async duplicateItem(listId: string, itemId: string, input: DuplicateItem) {
      const me = await beginListChange("duplicateItem", listId);
      const list = findList(me, listId);
      const index = list.records.findIndex((record) => record.id === itemId);
      const record = list.records[index];
      if (!record) fail(404, "item_not_found");
      const { id } = parse(duplicateItemSchema, input);
      const replayed = replayedAdd(list, id);
      if (replayed) return checked(itemSchema, replayed);
      requireItemRoom(me, list);
      const createdAt = now();
      const source = itemOf(record);
      const copy = {
        ...(source.kind === "kanban" ? source : { ...source, done: false }),
        id,
        addedBy: me.id,
        version: 1,
        createdAt,
        updatedAt: createdAt,
      };
      const records = [...list.records];
      records.splice(index + 1, 0, recordOf(copy));
      replaceList({ ...list, updatedAt: createdAt, records });
      return checked(itemSchema, copy);
    },
    async bulkItems(listId: string, input: BulkItems) {
      const me = await beginListChange(
        "bulkItems",
        listId,
        input.action === "delete" || input.action === "deleteCompleted" ? "reduce" : "edit",
      );
      const list = findList(me, listId);
      const change = parse(bulkItemsSchema, input);
      if (change.action === "undoAdd") {
        const current = detail(me, list);
        if (
          new Set(change.expected.map((item) => item.id)).size !== change.expected.length ||
          change.expected.some(({ id, version, updatedAt, state, count }) => {
            const item = current.items.find((row) => row.id === id);
            return (
              !item ||
              item.version !== version ||
              item.updatedAt !== updatedAt ||
              (item.kind === "stepper" ? item.count : null) !== count ||
              (item.kind === "kanban" ? item.stage : item.done) !== state ||
              current.attachments.some((a) => a.itemId === id)
            );
          })
        )
          fail(409, "item_changed");
      }
      if (change.action === "tag") requireTag(list, change.tagId);
      const updatedAt = now();
      const next = withItems(
        list,
        bulkChanged(detail(me, list).items, change, updatedAt),
        updatedAt,
      );
      replaceList(next);
      return checked(listDetailSchema, detail(me, next));
    },
    async createTag(listId: string, input: CreateTag) {
      const me = await beginListChange("createTag", listId);
      const list = findList(me, listId);
      const { id, name } = parse(createTagSchema, input);
      const replayed = list.tags.find((tag) => tag.id === id);
      if (replayed) return checked(tagSchema, replayed);
      if (list.owner === me.id && !subscription.active() && list.tags.length >= v4FreeLimits.tags) {
        fail(402, "subscription_required");
      }
      if (world.lists.some((entry) => entry.tags.some((tag) => tag.id === id))) {
        fail(409, "id_taken");
      }
      if (list.tags.some((tag) => sameName(tag.name, name))) fail(409, "tag_name_taken");
      if (list.tags.length >= tagsPerList) fail(409, "tag_limit_reached");
      const tag = { id, name };
      replaceList({ ...list, updatedAt: now(), tags: [...list.tags, tag] });
      return checked(tagSchema, tag);
    },
    async renameTag(listId: string, tagId: string, input: RenameTag) {
      const me = await beginListChange("renameTag", listId);
      const list = findList(me, listId);
      const { name } = parse(renameTagSchema, input);
      requireTag(list, tagId);
      if (list.tags.some((tag) => tag.id !== tagId && sameName(tag.name, name))) {
        fail(409, "tag_name_taken");
      }
      const tag = { id: tagId, name };
      replaceList({
        ...list,
        updatedAt: now(),
        tags: list.tags.map((entry) => (entry.id === tagId ? tag : entry)),
      });
      return checked(tagSchema, tag);
    },
    async deleteTag(listId: string, tagId: string) {
      const me = await beginListChange("deleteTag", listId, "reduce");
      const list = findList(me, listId);
      requireTag(list, tagId);
      const updatedAt = now();
      replaceList({
        ...list,
        updatedAt,
        tags: list.tags.filter((tag) => tag.id !== tagId),
        records: list.records.map((record) =>
          record.tagId === tagId ? { ...record, tagId: null, updatedAt } : record,
        ),
      });
    },
    async search(text: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      const me = await begin("search");
      const { q } = parse(searchQuerySchema, { q: text });
      const needle = searchText(q);
      const has = (value: string) => searchText(value).includes(needle);
      const reference = ({ id, name, kind, icon, color }: StoredList) => ({
        id,
        name,
        kind,
        icon,
        color,
      });
      const byName = (a: { name: string }, b: { name: string }) =>
        a.name.toLocaleLowerCase().localeCompare(b.name.toLocaleLowerCase());
      const lists = visibleTo(me);
      const all: SearchResult[] = [
        ...[...lists]
          .filter((list) => has(list.name))
          .sort(byName)
          .map((list) => ({ match: "list" as const, list: reference(list) })),
        ...lists
          .flatMap((list) => list.tags.filter((tag) => has(tag.name)).map((tag) => ({ list, tag })))
          .sort((a, b) => byName(a.tag, b.tag))
          .map(({ list, tag }) => ({ match: "tag" as const, list: reference(list), tag })),
        ...lists
          .flatMap((list) =>
            list.records
              .filter((record) => has(record.name) || has(record.notes))
              .map((record) => ({ list, item: itemOf(record) })),
          )
          .sort((a, b) => b.item.updatedAt.localeCompare(a.item.updatedAt))
          .map(({ list, item }) => ({ match: "item" as const, list: reference(list), item })),
      ];
      return checked(searchResultsSchema, {
        results: all.slice(0, searchResults),
        more: all.length > searchResults,
      });
    },
    async deleteItem(listId: string, itemId: string) {
      const me = await beginListChange("deleteItem", listId, "reduce");
      const list = findList(me, listId);
      findItem(list, itemId);
      replaceList({
        ...list,
        updatedAt: now(),
        records: list.records.filter((record) => record.id !== itemId),
      });
    },
    async previewItems(listId: string, input: SmartAdd) {
      const { preview } = await propose("previewItems", listId, input);
      return preview;
    },
    async smartAddItems(listId: string, input: SmartAdd) {
      const { me, list, preview } = await propose("smartAddItems", listId, input);
      const { next, created } = withNewItems(me, list, preview.items);
      replaceList(next);
      return checked(smartAddResultSchema, { ...preview, items: created });
    },
    async describeList(input: DescribeList) {
      const me = await beginSubscribed("describeList");
      const { id, description: _description } = parse(describeListSchema, input);
      const existing = world.lists.find((list) => list.id === id);
      if (existing) {
        return existing.owner === me.id
          ? checked(listDetailSchema, detail(me, existing))
          : fail(409, "id_taken");
      }
      if (ownedCount(me) >= listsPerAccount) fail(409, "list_limit_reached");
      const answer = generate(me, describedListAnswerSchema) ?? fail(503, "ai_failed");
      const { items, ...settings } = answer;
      createList(me, { id, ...settings });
      const list = findList(me, id);
      const { next } = withNewItems(
        me,
        list,
        items.map((draft) => itemFromDraft(list.kind, draft)),
      );
      replaceList(next);
      return checked(listDetailSchema, detail(me, next));
    },
    async createStarterList(input: CreateStarterList) {
      const me = await beginSubscribed("createStarterList");
      const { id, items, ...settings } = parse(createStarterListSchema, input);
      const made = world.starterLists.get(me.id);
      if (made !== undefined) {
        const first = world.lists.find((list) => list.id === made && list.owner === me.id);
        return first
          ? checked(listDetailSchema, detail(me, first))
          : fail(409, "starter_list_made");
      }
      if (items.length > itemsPerList) fail(409, "item_limit_reached");
      const fitted = items.map(({ kind: requested, name, ...fields }) => ({
        name,
        ...fields,
        kind: kindIn(settings.kind, requested, fields),
      }));
      if (world.lists.some((list) => list.id === id)) fail(409, "id_taken");
      createList(me, { id, ...settings });
      world.starterLists.set(me.id, id);
      const { next } = withNewItems(me, findList(me, id), fitted);
      replaceList(next);
      return checked(listDetailSchema, detail(me, next));
    },
    async receivedInvitations(signal?: AbortSignal) {
      stopIfAborted(signal);
      const me = await begin("receivedInvitations");
      if (!me.emailVerified) return [];
      const email = emailKey(me.email);
      const received = world.lists.flatMap((list) =>
        list.invitations
          .filter((invitation) => invitation.email === email)
          .map((invitation) => {
            const owner = personOf(list.owner);
            const { id, name, kind, icon, color } = list;
            return {
              id: invitation.id,
              createdAt: invitation.createdAt,
              list: { id, name, kind, icon, color },
              from: { name: owner.name, email: owner.email },
            };
          }),
      );
      return checked(
        receivedInvitationsSchema,
        received.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      );
    },
    async acceptInvitation(invitationId: string) {
      const me = await begin("acceptInvitation");
      const list = invitationFor(me, invitationId);
      if (!me.emailVerified) fail(403, "email_not_verified");
      if (world.subscribed.get(list.owner)?.() === false) fail(402, "owner_subscription_required");
      const joined = canOpen(list, me.id)
        ? list.editors
        : [...list.editors, { id: me.id, joinedAt: now() }];
      const next = { ...withoutInvitation(list, invitationId), editors: joined };
      replaceList(next);
      return checked(listSchema, summary(me, next));
    },
    async declineInvitation(invitationId: string) {
      const me = await begin("declineInvitation");
      replaceList(withoutInvitation(invitationFor(me, invitationId), invitationId));
    },
    async invite(listId: string, input: Invite) {
      const me = await beginSubscribed("invite");
      const list = ownersList(me, listId);
      if (!me.emailVerified) fail(403, "email_not_verified");
      const email = emailKey(parse(inviteSchema, input).email);
      const onList = members(list).some((member) => emailKey(member.email) === email);
      if (onList) fail(409, "already_on_list");
      const existing = list.invitations.find((invitation) => invitation.email === email);
      if (existing) return checked(invitationSchema, existing);
      if (list.editors.length + list.invitations.length >= collaboratorsPerList) {
        fail(409, "collaborator_limit_reached");
      }
      const invitation = { id: newId(), email, createdAt: now() };
      replaceList({ ...list, invitations: [...list.invitations, invitation] });
      return checked(invitationSchema, invitation);
    },
    async pendingInvitations(listId: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      const me = await begin("pendingInvitations");
      return checked(invitationsSchema, ownersList(me, listId).invitations);
    },
    async cancelInvitation(listId: string, invitationId: string) {
      const me = await begin("cancelInvitation");
      const list = ownersList(me, listId);
      if (!list.invitations.some((invitation) => invitation.id === invitationId)) {
        fail(404, "invitation_not_found");
      }
      replaceList(withoutInvitation(list, invitationId));
    },
    async removeCollaborator(listId: string, accountId: string) {
      const me = await begin("removeCollaborator");
      const list = ownersList(me, listId);
      if (!list.editors.some((editor) => editor.id === accountId)) {
        fail(404, "collaborator_not_found");
      }
      removedFrom(listId, [accountId]);
      replaceList(withoutEditors(list, (editor) => editor === accountId));
    },
    async leaveList(listId: string) {
      const me = await begin("leaveList");
      const list = findList(me, listId);
      if (list.owner === me.id) fail(403, "forbidden");
      removedFrom(listId, [me.id]);
      replaceList(withoutEditors(list, (editor) => editor === me.id));
    },
    async stopSharing(listId: string) {
      const me = await begin("stopSharing");
      const list = ownersList(me, listId);
      removedFrom(
        listId,
        list.editors.map((editor) => editor.id),
      );
      replaceList({ ...withoutEditors(list, (accountId) => accountId !== me.id), invitations: [] });
    },
    async addAttachment(listId: string, itemId: string, input: NewAttachment) {
      const me = await beginListChange("addAttachment", listId, "paid");
      const name = parse(attachmentNameSchema, input.name);
      const type = attachmentTypeSchema.parse(input.file.type);
      if (input.file.size > attachmentBytes) fail(413, "file_too_large");
      const list = findList(me, listId);
      findItem(list, itemId);
      const existing = world.lists
        .flatMap((entry) => entry.attachments)
        .find((attachment) => attachment.id === input.id);
      if (existing) {
        if (existing.itemId !== itemId) fail(409, "id_taken");
        return checked(attachmentSchema, attachmentOf(existing));
      }
      ensureRoom(list.owner, input.file.size);
      const createdAt = now();
      const attachment: StoredAttachment = {
        id: input.id,
        itemId,
        name,
        type,
        size: input.file.size,
        addedBy: me.id,
        createdAt,
        fileKey: input.id,
      };
      world.files.set(attachment.fileKey, new Blob([input.file], { type }));
      replaceList({
        ...list,
        updatedAt: createdAt,
        attachments: [...list.attachments, attachment],
      });
      return checked(attachmentSchema, attachmentOf(attachment));
    },
    async attachmentFile(
      listId: string,
      itemId: string,
      attachmentId: string,
      signal?: AbortSignal,
    ) {
      stopIfAborted(signal);
      const me = await begin("attachmentFile");
      stopIfAborted(signal);
      const { fileKey } = findAttachment(findList(me, listId), itemId, attachmentId);
      return world.files.get(fileKey) ?? fail(404, "attachment_not_found");
    },
    async attachmentThumbnail(
      listId: string,
      itemId: string,
      attachmentId: string,
      signal?: AbortSignal,
    ) {
      stopIfAborted(signal);
      const me = await begin("attachmentThumbnail");
      stopIfAborted(signal);
      const attachment = findAttachment(findList(me, listId), itemId, attachmentId);
      const file = world.files.get(attachment.fileKey);
      if (!hasThumbnail(attachment) || file === undefined) fail(404, "attachment_not_found");
      return file;
    },
    async deleteAttachment(listId: string, itemId: string, attachmentId: string) {
      const me = await beginListChange("deleteAttachment", listId, "paid");
      const list = findList(me, listId);
      findAttachment(list, itemId, attachmentId);
      replaceList({
        ...list,
        updatedAt: now(),
        attachments: list.attachments.filter((attachment) => attachment.id !== attachmentId),
      });
    },
  } satisfies TastikClient & {
    ai: LocalTastikAi;
    holdNext(operation: Operation): () => void;
    failNext(operation: Operation, error: Error): void;
    lastEmail: typeof account.lastEmail;
    anotherDevice: typeof account.anotherDevice;
    openLink: (link: string) => Promise<void>;
    subscribe(): void;
    lapse(): void;
    forgetStarterList(): void;
    registerAssistant(input: { clientName: string | null; redirectUri: string }): string;
  };
}

export type LocalTastikClient = ReturnType<typeof createLocalTastikClient>;
