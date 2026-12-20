import {
  accountPreferencesSchema,
  bulkItemsSchema,
  createItemSchema,
  createListSchema,
  createStarterListSchema,
  createTagSchema,
  duplicateItemSchema,
  duplicateListSchema,
  isDone,
  isV4FreeKind,
  itemFields,
  itemSchema,
  listDetailSchema,
  listPreferencesSchema,
  listSchema,
  listSettingsFor,
  listsSchema,
  moveItemSchema,
  newAccountPreferences,
  newItemDefaults,
  newListDefaults,
  newListPreferences,
  renameTagSchema,
  searchQuerySchema,
  searchResultsSchema,
  tagSchema,
  updateAccountPreferencesSchema,
  updateItemSchema,
  updateListPreferencesSchema,
  updateListSchema,
  versionedItemFields,
  type CreateItem,
  type CreateList,
  type ListKind,
} from "@tastik/contracts";
import {
  accountPreferences,
  bulkChangeItems,
  createItem,
  createList,
  createStarterList,
  createTag,
  deleteItem,
  deleteList,
  deleteTag,
  duplicateItem,
  duplicateList,
  ensureRoom,
  getList,
  listLists,
  listOwner,
  ListsError,
  moveItem,
  renameTag,
  search,
  statusFor,
  updateAccountPreferences,
  updateItem,
  updateList,
  updateListPreferences,
  type ListsContext,
  type StorageContext,
} from "@tastik/server/domain";
import type { TastikClient } from "../../../client.ts";
import { localAi } from "../../ai/adapters/local.ts";
import { localAssistants } from "../../assistants/adapters/local.ts";
import { localAttachments } from "../../attachments/adapters/local.ts";
import { localV4Import } from "../../imports/adapters/local.ts";
import { localLive } from "../../live/adapters/local.ts";
import { localSharing } from "../../sharing/adapters/local.ts";
import { localWidgets } from "../../widgets/adapters/local.ts";
import { checked, fail, parse } from "./local-answers.ts";
import { localAttachmentStore } from "./local-attachment-store.ts";
import { localListStore } from "./local-list-store.ts";
import { localSignIn, type LocalSessionOptions, type Operation } from "./local-session.ts";
import { forgetAccount, planEnded } from "./local-world.ts";

export type { TastikClientSources } from "./local-session.ts";
export {
  createLocalTastikWorld,
  type LocalTastikAi,
  type LocalTastikWorld,
} from "./local-world.ts";

export interface ListSeed extends Omit<CreateList, "id"> {
  readonly items?: readonly Omit<CreateItem, "id">[];
}

export interface LocalTastikClientOptions extends LocalSessionOptions {
  readonly lists?: readonly ListSeed[];
}

type ChangeAccess = "edit" | "reduce" | "paid";

async function refusing<Result>(work: () => Promise<Result>): Promise<Result> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ListsError) fail(statusFor[error.code], error.code);
    throw error;
  }
}

function localSession(options: LocalSessionOptions) {
  const signIn = localSignIn(options);
  const { world, limits, subscription, now, newId, begin } = signIn;
  const store = localListStore(world);
  const storage: StorageContext = {
    store: localAttachmentStore(world.tables),
    rules: limits,
    inFreeTrial: async (accountId) => world.plans.get(accountId)?.inFreeTrial() === true,
  };

  function listsContext(accountId: string): ListsContext {
    return {
      store,
      rules: {
        limits,
        itemFields,
        versionedItemFields,
        newItemDefaults,
        newListDefaults,
        listSettingsFor,
        isDone,
        newListPreferences,
        newAccountPreferences,
      },
      accountId,
      now,
      newId,
      ensureRoom: (ownerId, bytes) => ensureRoom(storage, ownerId, bytes),
    };
  }

  function requireOwnerPlan({ accountId }: ListsContext, ownerId: string) {
    if (!planEnded(world, ownerId)) return;
    if (ownerId !== accountId) throw new ListsError("owner_subscription_required");
    fail(402, "subscription_required");
  }

  async function changeable(context: ListsContext, listId: string, access: ChangeAccess) {
    const ownerId = await listOwner(context, listId);
    if (access === "paid" || ownerId !== context.accountId) requireOwnerPlan(context, ownerId);
    if (!planEnded(world, ownerId)) return context;
    return { ...context, store: await store.forV4Owner(ownerId, listId, access === "reduce") };
  }

  function answer<Result>(
    operation: Operation,
    work: (context: ListsContext) => Promise<Result>,
    signal?: AbortSignal,
  ) {
    return refusing(async () => work(listsContext(await begin(operation, signal))));
  }

  function answerSubscribed<Result>(
    operation: Operation,
    work: (context: ListsContext) => Promise<Result>,
  ) {
    return answer(operation, async (context) => {
      subscription.requireSubscription();
      return work(context);
    });
  }

  function change<Result>(
    operation: Operation,
    listId: string,
    access: ChangeAccess,
    work: (context: ListsContext) => Promise<Result>,
  ) {
    return answer(operation, async (context) => {
      const result = await work(await changeable(context, listId, access));
      world.rooms.changed(listId);
      return result;
    });
  }

  return {
    ...signIn,
    store,
    storage,
    listsContext,
    requireOwnerPlan,
    answer,
    answerSubscribed,
    change,
  };
}

export type LocalSession = ReturnType<typeof localSession>;

function localLists(
  session: LocalSession,
): Pick<
  TastikClient,
  | "listLists"
  | "getList"
  | "createList"
  | "updateList"
  | "duplicateList"
  | "deleteList"
  | "updateListPreferences"
  | "preferences"
  | "updatePreferences"
  | "createStarterList"
  | "search"
> {
  const { world, store, subscription, answer, answerSubscribed, change } = session;

  async function createContext(context: ListsContext, kind: ListKind) {
    if (subscription.active()) return context;
    if (!isV4FreeKind(kind)) subscription.requireSubscription();
    return { ...context, store: await store.forV4Owner(context.accountId, undefined, false) };
  }

  return {
    listLists: (signal) =>
      answer(
        "listLists",
        async (context) => checked(listsSchema, await listLists(context)),
        signal,
      ),
    getList: (listId, signal) =>
      answer(
        "getList",
        async (context) => checked(listDetailSchema, await getList(context, listId)),
        signal,
      ),
    async createList(input) {
      const list = parse(createListSchema, input);
      return answer("createList", async (context) =>
        checked(listSchema, await createList(await createContext(context, list.kind), list)),
      );
    },
    async updateList(listId, input) {
      const changes = parse(updateListSchema, input);
      const access = changes.kind && !isV4FreeKind(changes.kind) ? "paid" : "edit";
      return change("updateList", listId, access, async (context) =>
        checked(listSchema, await updateList(context, listId, changes)),
      );
    },
    async duplicateList(listId, input) {
      const copy = parse(duplicateListSchema, input);
      return answerSubscribed("duplicateList", async (context) => {
        const list = checked(listSchema, await duplicateList(context, listId, copy));
        world.rooms.changed(listId);
        return list;
      });
    },
    deleteList: (listId) =>
      change("deleteList", listId, "reduce", (context) => deleteList(context, listId)),
    async updateListPreferences(listId, input) {
      const changes = parse(updateListPreferencesSchema, input);
      return answer("updateListPreferences", async (context) => {
        const preferences = await updateListPreferences(context, listId, changes);
        world.rooms.changed(listId);
        return checked(listPreferencesSchema, preferences);
      });
    },
    preferences: (signal) =>
      answer(
        "preferences",
        async (context) => checked(accountPreferencesSchema, await accountPreferences(context)),
        signal,
      ),
    async updatePreferences(input) {
      const changes = parse(updateAccountPreferencesSchema, input);
      return answer("updatePreferences", async (context) =>
        checked(accountPreferencesSchema, await updateAccountPreferences(context, changes)),
      );
    },
    async createStarterList(input) {
      const { items, ...list } = parse(createStarterListSchema, input);
      return answerSubscribed("createStarterList", async (context) =>
        checked(listDetailSchema, await createStarterList(context, list, items)),
      );
    },
    async search(text, signal) {
      const { q } = parse(searchQuerySchema, { q: text });
      return answer(
        "search",
        async (context) => checked(searchResultsSchema, await search(context, q)),
        signal,
      );
    },
  };
}

function localItems({
  change,
}: LocalSession): Pick<
  TastikClient,
  | "createItem"
  | "updateItem"
  | "moveItem"
  | "duplicateItem"
  | "bulkItems"
  | "deleteItem"
  | "createTag"
  | "renameTag"
  | "deleteTag"
> {
  return {
    async createItem(listId, input, onInsert) {
      const fields = parse(createItemSchema, input);
      return change("createItem", listId, "edit", async (context) => {
        const { item, created } = await createItem(context, listId, fields);
        if (created) onInsert?.();
        return checked(itemSchema, item);
      });
    },
    async updateItem(listId, itemId, input) {
      const changes = parse(updateItemSchema, input);
      return change("updateItem", listId, "edit", async (context) =>
        checked(itemSchema, await updateItem(context, listId, itemId, changes)),
      );
    },
    async moveItem(listId, itemId, input) {
      const move = parse(moveItemSchema, input);
      return change("moveItem", listId, "edit", async (context) =>
        checked(listDetailSchema, await moveItem(context, listId, itemId, move)),
      );
    },
    async duplicateItem(listId, itemId, input) {
      const copy = parse(duplicateItemSchema, input);
      return change("duplicateItem", listId, "edit", async (context) =>
        checked(itemSchema, await duplicateItem(context, listId, itemId, copy)),
      );
    },
    async bulkItems(listId, input) {
      const bulk = parse(bulkItemsSchema, input);
      const reducing = bulk.action === "delete" || bulk.action === "deleteCompleted";
      return change("bulkItems", listId, reducing ? "reduce" : "edit", async (context) =>
        checked(listDetailSchema, await bulkChangeItems(context, listId, bulk)),
      );
    },
    deleteItem: (listId, itemId) =>
      change("deleteItem", listId, "reduce", (context) => deleteItem(context, listId, itemId)),
    async createTag(listId, input) {
      const tag = parse(createTagSchema, input);
      return change("createTag", listId, "edit", async (context) =>
        checked(tagSchema, await createTag(context, listId, tag)),
      );
    },
    async renameTag(listId, tagId, input) {
      const tag = parse(renameTagSchema, input);
      return change("renameTag", listId, "edit", async (context) =>
        checked(tagSchema, await renameTag(context, listId, tagId, tag)),
      );
    },
    deleteTag: (listId, tagId) =>
      change("deleteTag", listId, "reduce", (context) => deleteTag(context, listId, tagId)),
  };
}

function seedLists(
  { world, newId, listsContext }: LocalSession,
  accountId: string,
  lists: readonly ListSeed[],
) {
  const context = listsContext(accountId);
  const seeds = [...lists].reverse().map(({ items = [], ...list }) => ({
    list: parse(createListSchema, { id: newId(), ...list }),
    items: items.map((item) => parse(createItemSchema, { id: newId(), ...item })),
  }));
  world.seeded = world.seeded.then(async () => {
    for (const { list, items } of seeds) {
      await createList(context, list);
      for (const item of items) await createItem(context, list.id, item);
    }
  });
}

export function createLocalTastikClient(options: LocalTastikClientOptions = {}) {
  const session = localSession(options);
  const { world, store, account, subscription, controls, signedIn, newId } = session;

  const owner = account.accountFor(options.account ?? "you@example.com");
  if (owner) {
    world.people.set(owner.id, owner);
    seedLists(session, owner.id, options.lists ?? []);
  }

  return {
    newId,
    ai: world.ai,
    ...account.methods,
    ...subscription.methods,
    ...localLists(session),
    ...localItems(session),
    ...localAttachments(session),
    ...localSharing(session),
    ...localAi(session),
    ...localV4Import(session),
    ...localAssistants(session),
    ...localWidgets(session),
    ...localLive(session),
    async changeName(input: Parameters<TastikClient["changeName"]>[0]) {
      const changed = await account.methods.changeName(input);
      signedIn();
      return changed;
    },
    async deleteAccount() {
      const { id } = signedIn();
      await account.methods.deleteAccount();
      await world.seeded;
      await store.deleteOwnedBy(id);
      forgetAccount(world, id);
    },
    lastEmail: account.lastEmail,
    anotherDevice: account.anotherDevice,
    openLink: account.openLink,
    subscribe: session.subscribe,
    lapse: subscription.lapse,
    holdNext: controls.holdNext,
    failNext: controls.failNext,
    forgetStarterList() {
      world.tables.starterLists.delete(signedIn().id);
    },
  } satisfies TastikClient & Record<string, unknown>;
}

export type LocalTastikClient = ReturnType<typeof createLocalTastikClient>;
