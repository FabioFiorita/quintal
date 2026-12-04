import { appOriginHeader } from "@quintal/auth/contracts";
import { subscriptionManagementSchema, subscriptionSchema } from "@quintal/subscriptions/contracts";
import {
  accountPreferencesSchema,
  apiErrorSchema,
  listPreferencesSchema,
  searchResultsSchema,
  tagSchema,
  itemSchema,
  listDetailSchema,
  listSchema,
  listsSchema,
  type CreateItem,
  type CreateList,
  type BulkItems,
  type CreateTag,
  type RenameTag,
  type DuplicateItem,
  type DuplicateList,
  type UpdateAccountPreferences,
  type UpdateListPreferences,
  type MoveItem,
  type UpdateItem,
  type UpdateList,
} from "@tastik/contracts";
import type { TastikApp } from "@tastik/server";
import { hc } from "hono/client";
import type { TastikClient } from "../../../client.ts";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import type { SessionStore } from "../../../session-store.ts";
import { httpAccount } from "../../account/adapters/http.ts";

interface ApiResponse {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<unknown>;
}

async function readBody<T>(response: ApiResponse, schema: { parse(value: unknown): T }) {
  try {
    return schema.parse(await response.json());
  } catch (cause) {
    throw new TastikContractError(response.status, cause);
  }
}

async function readResponse<T>(response: ApiResponse, schema: { parse(value: unknown): T }) {
  if (!response.ok) {
    throw new TastikApiError(response.status, await readBody(response, apiErrorSchema));
  }
  return readBody(response, schema);
}

async function readEmpty(response: ApiResponse) {
  if (!response.ok) {
    throw new TastikApiError(response.status, await readBody(response, apiErrorSchema));
  }
}

export function createTastikClient(
  baseUrl: string,
  options: {
    fetch?: typeof fetch;
    session?: SessionStore;
    appOrigin?: string;
    newId: () => string;
  },
): TastikClient {
  const send = options.fetch ?? fetch;
  const store = options.session;
  const appOrigin = options.appOrigin;
  const request: typeof fetch = store
    ? async (input, init) => {
        const token = await store.get();
        const headers = new Headers(init?.headers);
        if (token) headers.set("authorization", `Bearer ${token}`);
        if (appOrigin) headers.set(appOriginHeader, appOrigin);
        return send(input, { ...init, headers, credentials: "omit" });
      }
    : (input, init) => send(input, init);
  const api = hc<TastikApp>(baseUrl, { fetch: request }).api;
  const { lists, subscription, preferences } = api;
  const list = lists[":listId"];
  const item = list.items[":itemId"];
  return {
    ...httpAccount(baseUrl, request, store),
    newId: options.newId,
    async subscription(signal?: AbortSignal) {
      return readResponse(
        await subscription.$get(undefined, { init: { signal } }),
        subscriptionSchema,
      );
    },
    async subscriptionManagement(signal?: AbortSignal) {
      return readResponse(
        await subscription.management.$get(undefined, { init: { signal } }),
        subscriptionManagementSchema,
      );
    },
    async listLists(signal?: AbortSignal) {
      return readResponse(await lists.$get(undefined, { init: { signal } }), listsSchema);
    },
    async getList(listId: string, signal?: AbortSignal) {
      return readResponse(
        await list.$get({ param: { listId } }, { init: { signal } }),
        listDetailSchema,
      );
    },
    async createList(input: CreateList) {
      return readResponse(await lists.$post({ json: input }), listSchema);
    },
    async updateList(listId: string, input: UpdateList) {
      return readResponse(await list.$patch({ param: { listId }, json: input }), listSchema);
    },
    async deleteList(listId: string) {
      await readEmpty(await list.$delete({ param: { listId } }));
    },
    async duplicateList(listId: string, input: DuplicateList) {
      return readResponse(
        await list.duplicate.$post({ param: { listId }, json: input }),
        listSchema,
      );
    },
    async updateListPreferences(listId: string, input: UpdateListPreferences) {
      return readResponse(
        await list.preferences.$patch({ param: { listId }, json: input }),
        listPreferencesSchema,
      );
    },
    async preferences(signal?: AbortSignal) {
      return readResponse(
        await preferences.$get(undefined, { init: { signal } }),
        accountPreferencesSchema,
      );
    },
    async updatePreferences(input: UpdateAccountPreferences) {
      return readResponse(await preferences.$patch({ json: input }), accountPreferencesSchema);
    },
    async createItem(listId: string, input: CreateItem) {
      return readResponse(await list.items.$post({ param: { listId }, json: input }), itemSchema);
    },
    async updateItem(listId: string, itemId: string, input: UpdateItem) {
      return readResponse(
        await item.$patch({ param: { listId, itemId }, json: input }),
        itemSchema,
      );
    },
    async moveItem(listId: string, itemId: string, input: MoveItem) {
      return readResponse(
        await item.move.$post({ param: { listId, itemId }, json: input }),
        listDetailSchema,
      );
    },
    async duplicateItem(listId: string, itemId: string, input: DuplicateItem) {
      return readResponse(
        await item.duplicate.$post({ param: { listId, itemId }, json: input }),
        itemSchema,
      );
    },
    async bulkItems(listId: string, input: BulkItems) {
      return readResponse(
        await list.items.bulk.$post({ param: { listId }, json: input }),
        listDetailSchema,
      );
    },
    async createTag(listId: string, input: CreateTag) {
      return readResponse(await list.tags.$post({ param: { listId }, json: input }), tagSchema);
    },
    async renameTag(listId: string, tagId: string, input: RenameTag) {
      return readResponse(
        await list.tags[":tagId"].$patch({ param: { listId, tagId }, json: input }),
        tagSchema,
      );
    },
    async deleteTag(listId: string, tagId: string) {
      await readEmpty(await list.tags[":tagId"].$delete({ param: { listId, tagId } }));
    },
    async search(text: string, signal?: AbortSignal) {
      return readResponse(
        await api.search.$get({ query: { q: text } }, { init: { signal } }),
        searchResultsSchema,
      );
    },
    async deleteItem(listId: string, itemId: string) {
      await readEmpty(await item.$delete({ param: { listId, itemId } }));
    },
  };
}
