import { responseReader } from "@quintal/api/client";
import { accountFetch, accountRequest, httpAccount, type SessionStore } from "@quintal/auth/client";
import { subscriptionManagementSchema, subscriptionSchema } from "@quintal/subscriptions/contracts";
import {
  accountPreferencesSchema,
  apiErrorSchema,
  attachmentSchema,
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
import type { NewAttachment, TastikClient } from "../../../client.ts";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import { tastikAccount } from "../../account/setup.ts";
import { fetchFileTransport, RefusedDownload, type FileTransport } from "./file-transport.ts";

const { read: readResponse, empty: readEmpty } = responseReader({
  errorSchema: apiErrorSchema,
  refused: (status, body) => new TastikApiError(status, body),
  malformed: (status, cause) => new TastikContractError(status, cause),
});

export function createTastikClient(
  baseUrl: string,
  options: {
    fetch?: typeof fetch;
    files?: FileTransport;
    session?: SessionStore;
    appOrigin?: string;
    newId: () => string;
  },
): TastikClient {
  const account = { session: options.session, appOrigin: options.appOrigin };
  const request = accountFetch({ fetch: options.fetch, ...account });
  const authorize = accountRequest(account);
  const files = options.files ?? fetchFileTransport(options.fetch);
  const api = hc<TastikApp>(baseUrl, { fetch: request }).api;
  const { lists, subscription, preferences } = api;
  const list = lists[":listId"];
  const item = list.items[":itemId"];
  const attachment = item.attachments[":attachmentId"];
  return {
    ...httpAccount({ baseUrl, fetch: request, session: options.session, product: tastikAccount }),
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
    async addAttachment(listId: string, itemId: string, { id, name, file }: NewAttachment) {
      const url = attachment.$url({ param: { listId, itemId, attachmentId: id }, query: { name } });
      const init = await authorize({
        method: "PUT",
        headers: { "content-type": file.type || "application/octet-stream" },
      });
      return readResponse(await files.upload(url.href, { ...init, body: file }), attachmentSchema);
    },
    async attachmentFile(
      listId: string,
      itemId: string,
      attachmentId: string,
      signal?: AbortSignal,
    ) {
      const url = attachment.file.$url({ param: { listId, itemId, attachmentId } });
      const init = await authorize({ signal });
      return files.download(url.href, init).catch(async (failure: unknown) => {
        if (failure instanceof RefusedDownload) await readEmpty(failure.response);
        throw failure;
      });
    },
    async deleteAttachment(listId: string, itemId: string, attachmentId: string) {
      await readEmpty(await attachment.$delete({ param: { listId, itemId, attachmentId } }));
    },
  };
}
