import { responseReader } from "@quintal/api/client";
import { accountFetch, accountRequest, httpAccount, type SessionStore } from "@quintal/auth/client";
import { subscriptionManagementSchema, subscriptionSchema } from "@quintal/subscriptions/contracts";
import {
  accountPreferencesSchema,
  apiErrorWithAiSchema,
  invitationSchema,
  invitationsSchema,
  liveTicketSchema,
  receivedInvitationsSchema,
  type Invite,
  attachmentSchema,
  listPreferencesSchema,
  searchResultsSchema,
  tagSchema,
  itemCreatedHeader,
  itemSchema,
  listDetailSchema,
  listSchema,
  listsSchema,
  itemPreviewSchema,
  smartAddResultSchema,
  organizedItemsSchema,
  v4ImportResultSchema,
  v4ImportStatusSchema,
  v4ActiveListsSchema,
  widgetSnapshotSchema,
  type V4ActiveLists,
  type V4ImportPayload,
  connectedAssistantsSchema,
  oauthConsentSchema,
  oauthDecisionSchema,
  type AssistantScope,
  type OAuthAuthorizeRequest,
  type CreateItem,
  listReplySchema,
  type CreateDraftedList,
  type ListMessage,
  type CreateStarterList,
  type SmartAdd,
  type OrganizeItems,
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
import type { ListWatch, NewAttachment, TastikClient } from "../../../client.ts";
import { TastikApiError, TastikContractError } from "../../../errors.ts";
import { tastikAccount } from "../../account/setup.ts";
import { fetchFileTransport, RefusedDownload, type FileTransport } from "./file-transport.ts";
import {
  liveSocketUrl,
  openWebSocket,
  watchOverSocket,
  type OpenLiveSocket,
} from "../../live/socket.ts";

const { read: readResponse, empty: readEmpty } = responseReader({
  errorSchema: apiErrorWithAiSchema,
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
    userAgent?: string;
    language?: string;
    newId: () => string;
    openLiveSocket?: OpenLiveSocket;
  },
): TastikClient {
  const account = {
    session: options.session,
    appOrigin: options.appOrigin,
    userAgent: options.userAgent,
    language: options.language,
  };
  const request = accountFetch({ fetch: options.fetch, ...account });
  const authorize = accountRequest(account);
  const files = options.files ?? fetchFileTransport(options.fetch);
  const api = hc<TastikApp>(baseUrl, { fetch: request }).api;
  const { lists, subscription, preferences, invitations, imports, oauth, widgets } = api;
  const assistants = api.account.assistants;
  const list = lists[":listId"];
  const item = list.items[":itemId"];
  const attachment = item.attachments[":attachmentId"];

  async function download(url: URL, signal: AbortSignal | undefined) {
    const init = await authorize({ signal });
    return files.download(url.href, init).catch(async (failure: unknown) => {
      if (failure instanceof RefusedDownload) await readEmpty(failure.response);
      throw failure;
    });
  }

  return {
    ...httpAccount({ baseUrl, fetch: request, session: options.session, product: tastikAccount }),
    newId: options.newId,
    mcpUrl: new URL("/api/mcp", baseUrl).href,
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
    async v4ActiveLists(signal?: AbortSignal) {
      return readResponse(
        await imports.v4["active-lists"].$get(undefined, { init: { signal } }),
        v4ActiveListsSchema.nullable(),
      );
    },
    async setV4ActiveLists(input: V4ActiveLists) {
      return readResponse(
        await imports.v4["active-lists"].$put({ json: input }),
        v4ActiveListsSchema,
      );
    },
    async v4ImportReceipt(signal?: AbortSignal) {
      const status = await readResponse(
        await imports.v4.$get(undefined, { init: { signal } }),
        v4ImportStatusSchema,
      );
      return status.receipt;
    },
    async importV4Data(input: V4ImportPayload) {
      return readResponse(await imports.v4.$post({ json: input }), v4ImportResultSchema);
    },
    async oauthConsentDetails(request: OAuthAuthorizeRequest, signal?: AbortSignal) {
      return readResponse(
        await oauth.authorize.$get({ query: request }, { init: { signal } }),
        oauthConsentSchema,
      );
    },
    async approveOAuthConsent(request: OAuthAuthorizeRequest, scope: AssistantScope) {
      return readResponse(
        await oauth.authorize.approve.$post({ json: { request, scope } }),
        oauthDecisionSchema,
      );
    },
    async denyOAuthConsent(request: OAuthAuthorizeRequest) {
      return readResponse(
        await oauth.authorize.deny.$post({ json: { request } }),
        oauthDecisionSchema,
      );
    },
    async listAssistants(signal?: AbortSignal) {
      return readResponse(
        await assistants.$get(undefined, { init: { signal } }),
        connectedAssistantsSchema,
      );
    },
    async disconnectAssistant(assistantId: string) {
      await readEmpty(await assistants[":assistantId"].$delete({ param: { assistantId } }));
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
    async widgetSnapshot(signal?: AbortSignal) {
      return readResponse(
        await widgets.lists.$get(undefined, { init: { signal } }),
        widgetSnapshotSchema,
      );
    },
    watchList(listId: string, watch: ListWatch) {
      return watchOverSocket({
        ticket: async () =>
          readResponse(await list.live.$get({ param: { listId } }), liveTicketSchema),
        socketUrl: (ticket) => liveSocketUrl(baseUrl, ticket),
        openSocket: options.openLiveSocket ?? openWebSocket,
        watch,
      });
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
    async createItem(listId: string, input: CreateItem, onInsert?: () => void) {
      const response = await list.items.$post({ param: { listId }, json: input });
      const result = await readResponse(response, itemSchema);
      if (response.headers.get(itemCreatedHeader) === "1") onInsert?.();
      return result;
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
    async previewItems(listId: string, input: SmartAdd) {
      return readResponse(
        await list.items["preview-v1"].$post({ param: { listId }, json: input }),
        itemPreviewSchema,
      );
    },
    async smartAddItems(listId: string, input: SmartAdd) {
      return readResponse(
        await list.items["smart-add-v1"].$post({ param: { listId }, json: input }),
        smartAddResultSchema,
      );
    },
    async organizeItems(listId: string, input: OrganizeItems) {
      return readResponse(
        await list.items["organize-v1"].$post({ param: { listId }, json: input }),
        organizedItemsSchema,
      );
    },
    async chatList(input: ListMessage) {
      return readResponse(await lists["chat-v1"].$post({ json: input }), listReplySchema);
    },
    async createDraftedList(input: CreateDraftedList) {
      return readResponse(await lists["drafted-v1"].$post({ json: input }), listDetailSchema);
    },
    async createStarterList(input: CreateStarterList) {
      return readResponse(await lists.starter.$post({ json: input }), listDetailSchema);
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
    async receivedInvitations(signal?: AbortSignal) {
      return readResponse(
        await invitations.$get(undefined, { init: { signal } }),
        receivedInvitationsSchema,
      );
    },
    async acceptInvitation(invitationId: string) {
      return readResponse(
        await invitations[":invitationId"].accept.$post({ param: { invitationId } }),
        listSchema,
      );
    },
    async declineInvitation(invitationId: string) {
      await readEmpty(await invitations[":invitationId"].$delete({ param: { invitationId } }));
    },
    async invite(listId: string, input: Invite) {
      return readResponse(
        await list.invitations.$post({ param: { listId }, json: input }),
        invitationSchema,
      );
    },
    async pendingInvitations(listId: string, signal?: AbortSignal) {
      return readResponse(
        await list.invitations.$get({ param: { listId } }, { init: { signal } }),
        invitationsSchema,
      );
    },
    async cancelInvitation(listId: string, invitationId: string) {
      await readEmpty(
        await list.invitations[":invitationId"].$delete({ param: { listId, invitationId } }),
      );
    },
    async removeCollaborator(listId: string, accountId: string) {
      await readEmpty(
        await list.collaborators[":accountId"].$delete({ param: { listId, accountId } }),
      );
    },
    async leaveList(listId: string) {
      await readEmpty(await list.leave.$post({ param: { listId } }));
    },
    async stopSharing(listId: string) {
      await readEmpty(await list.sharing.$delete({ param: { listId } }));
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
      return download(attachment.file.$url({ param: { listId, itemId, attachmentId } }), signal);
    },
    async attachmentThumbnail(
      listId: string,
      itemId: string,
      attachmentId: string,
      signal?: AbortSignal,
    ) {
      return download(
        attachment.thumbnail.$url({ param: { listId, itemId, attachmentId } }),
        signal,
      );
    },
    async deleteAttachment(listId: string, itemId: string, attachmentId: string) {
      await readEmpty(await attachment.$delete({ param: { listId, itemId, attachmentId } }));
    },
  };
}
