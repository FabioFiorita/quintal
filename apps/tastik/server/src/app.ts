import { reportRequestError } from "@quintal/integrations/server";
import { OpenAPIHono, z } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { AiError, aiErrorBody, aiErrorStatus } from "@quintal/ai/server";
import { appVersionHeader, type AppVersionFile } from "@quintal/api/contracts";
import { healthRoute, requestTask, requireAppVersion } from "@quintal/api/server";
import {
  accountRecoveryPaths,
  tokenSessionHeader,
  twoFactorCookieHeader,
} from "@quintal/auth/contracts";
import {
  appleAppSiteAssociationRoute,
  authRoute,
  type AuthDependencies,
} from "@quintal/auth/server";
import {
  getSubscriptionManagementRoute,
  getSubscriptionRoute,
  revenueCatWebhookRoute,
  revenueCatWebhookPath,
  SubscriptionsError,
  subscriptionStatus,
} from "@quintal/subscriptions/server";
import { itemCreatedHeader, appleAppIds, phoneAppWebPaths, type ApiError } from "@tastik/contracts";
import tastikAppVersion from "@tastik/contracts/app-version.json" with { type: "json" };
import { AssistantsError, OAuthError } from "./features/assistants/domain.ts";
import { approveConsentRoute } from "./features/assistants/routes/approve-consent.ts";
import { authorizationServerMetadataRoute } from "./features/assistants/routes/authorization-server-metadata.ts";
import { denyConsentRoute } from "./features/assistants/routes/deny-consent.ts";
import { disconnectAssistantRoute } from "./features/assistants/routes/disconnect-assistant.ts";
import { issueTokenRoute } from "./features/assistants/routes/issue-token.ts";
import { listAssistantsRoute } from "./features/assistants/routes/list-assistants.ts";
import { mcpRoute } from "./features/assistants/routes/mcp.ts";
import { oauthConsentRoute } from "./features/assistants/routes/oauth-consent.ts";
import { protectedResourceMetadataRoute } from "./features/assistants/routes/protected-resource-metadata.ts";
import { registerClientRoute } from "./features/assistants/routes/register-client.ts";
import {
  assistantsStatus,
  oauthStatus,
  type AssistantsDependencies,
} from "./features/assistants/routes/shared.ts";
import { uploadFileRoute } from "./features/assistants/routes/upload-file.ts";
import { addAttachmentRoute } from "./features/attachments/routes/add-attachment.ts";
import { attachmentFileRoute } from "./features/attachments/routes/attachment-file.ts";
import { attachmentThumbnailRoute } from "./features/attachments/routes/attachment-thumbnail.ts";
import { deleteAttachmentRoute } from "./features/attachments/routes/delete-attachment.ts";
import { getActiveListsRoute } from "./features/imports/routes/get-active-lists.ts";
import { setActiveListsRoute } from "./features/imports/routes/set-active-lists.ts";
import { getV4ImportRoute } from "./features/imports/routes/get-v4-import.ts";
import { importV4Route } from "./features/imports/routes/import-v4.ts";
import type { ImportsDependencies } from "./features/imports/routes/shared.ts";
import { ListsError } from "./features/lists/domain.ts";
import { liveTicketRoute } from "./features/live/routes/live-ticket.ts";
import { createItemRoute } from "./features/lists/routes/create-item.ts";
import { createListRoute } from "./features/lists/routes/create-list.ts";
import { chatListRoute } from "./features/lists/routes/chat-list.ts";
import { createDraftedListRoute } from "./features/lists/routes/create-drafted-list.ts";
import { describeListRoute } from "./features/lists/routes/describe-list.ts";
import { createStarterListRoute } from "./features/lists/routes/create-starter-list.ts";
import { smartAddRoute } from "./features/lists/routes/smart-add.ts";
import { organizeItemsRoute } from "./features/lists/routes/organize-items.ts";
import { bulkItemsRoute } from "./features/lists/routes/bulk-items.ts";
import { searchRoute } from "./features/lists/routes/search.ts";
import { createTagRoute } from "./features/lists/routes/create-tag.ts";
import { deleteTagRoute } from "./features/lists/routes/delete-tag.ts";
import { renameTagRoute } from "./features/lists/routes/rename-tag.ts";
import { deleteItemRoute } from "./features/lists/routes/delete-item.ts";
import { duplicateItemRoute } from "./features/lists/routes/duplicate-item.ts";
import { deleteListRoute } from "./features/lists/routes/delete-list.ts";
import { duplicateListRoute } from "./features/lists/routes/duplicate-list.ts";
import { getPreferencesRoute } from "./features/lists/routes/get-preferences.ts";
import { updateListPreferencesRoute } from "./features/lists/routes/update-list-preferences.ts";
import { updatePreferencesRoute } from "./features/lists/routes/update-preferences.ts";
import { getListRoute } from "./features/lists/routes/get-list.ts";
import { listListsRoute } from "./features/lists/routes/list-lists.ts";
import { moveItemRoute } from "./features/lists/routes/move-item.ts";
import { statusFor, type ListsDependencies } from "./features/lists/routes/shared.ts";
import { updateItemRoute } from "./features/lists/routes/update-item.ts";
import { updateListRoute } from "./features/lists/routes/update-list.ts";
import { acceptInvitationRoute } from "./features/sharing/routes/accept-invitation.ts";
import { cancelInvitationRoute } from "./features/sharing/routes/cancel-invitation.ts";
import { declineInvitationRoute } from "./features/sharing/routes/decline-invitation.ts";
import { inviteRoute } from "./features/sharing/routes/invite.ts";
import { leaveListRoute } from "./features/sharing/routes/leave-list.ts";
import { pendingInvitationsRoute } from "./features/sharing/routes/pending-invitations.ts";
import { receivedInvitationsRoute } from "./features/sharing/routes/received-invitations.ts";
import { removeCollaboratorRoute } from "./features/sharing/routes/remove-collaborator.ts";
import { stopSharingRoute } from "./features/sharing/routes/stop-sharing.ts";
import { readWidgetListsRoute } from "./features/widgets/routes/read-lists.ts";

export const desktopOrigin = "tastik://app";

const listIdSchema = z.uuid();
const listWrites = new Set(["POST", "PUT", "PATCH", "DELETE"]);

type TastikBindings = ListsDependencies &
  ImportsDependencies &
  AuthDependencies &
  AssistantsDependencies;

export function createApp({ appVersion = tastikAppVersion }: { appVersion?: AppVersionFile } = {}) {
  const site = new OpenAPIHono<{ Bindings: TastikBindings }>()
    .route(
      "/",
      appleAppSiteAssociationRoute({ appIds: appleAppIds, appLinkPaths: phoneAppWebPaths }),
    )
    .route("/", protectedResourceMetadataRoute)
    .route("/", authorizationServerMetadataRoute);
  const app = site.basePath("/api");
  app.use(
    cors({
      origin: [desktopOrigin],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowHeaders: [
        "authorization",
        "content-type",
        tokenSessionHeader,
        twoFactorCookieHeader,
        appVersionHeader,
      ],
      exposeHeaders: ["set-auth-token", twoFactorCookieHeader, itemCreatedHeader],
      maxAge: 600,
    }),
  );
  app.use(
    requireAppVersion(appVersion, { open: [...accountRecoveryPaths, revenueCatWebhookPath] }),
  );
  app.use("/lists/:listId/*", async (context, next) => {
    await next();
    const listId = context.req.param("listId");
    if (
      listIdSchema.safeParse(listId).success &&
      listWrites.has(context.req.method) &&
      context.res.ok
    ) {
      context.env.rooms.changed(listId);
    }
  });
  return app
    .onError((error, context) => {
      if (error instanceof ListsError) {
        return context.json({ error: error.code } satisfies ApiError, statusFor[error.code]);
      }
      if (error instanceof SubscriptionsError) {
        return context.json(
          { error: error.code } satisfies ApiError,
          subscriptionStatus[error.code],
        );
      }
      if (error instanceof AssistantsError) {
        return context.json({ error: error.code } satisfies ApiError, assistantsStatus[error.code]);
      }
      if (error instanceof OAuthError) {
        return context.json(
          { error: error.code, error_description: error.message },
          oauthStatus[error.code],
          { "cache-control": "no-store" },
        );
      }
      if (error instanceof AiError) {
        if (error.code === "ai_failed") {
          reportRequestError(context.env.reporting, requestTask(context), error);
        }
        return context.json(aiErrorBody(error) satisfies ApiError, aiErrorStatus[error.code]);
      }
      reportRequestError(context.env.reporting, requestTask(context), error);
      throw error;
    })
    .route("/", healthRoute(appVersion.version))
    .route("/", authRoute)
    .route("/", revenueCatWebhookRoute)
    .route("/", getSubscriptionRoute)
    .route("/", getSubscriptionManagementRoute)
    .route("/", listListsRoute)
    .route("/", createListRoute)
    .route("/", describeListRoute)
    .route("/", chatListRoute)
    .route("/", createDraftedListRoute)
    .route("/", createStarterListRoute)
    .route("/", getListRoute)
    .route("/", readWidgetListsRoute)
    .route("/", liveTicketRoute)
    .route("/", updateListRoute)
    .route("/", deleteListRoute)
    .route("/", duplicateListRoute)
    .route("/", updateListPreferencesRoute)
    .route("/", getPreferencesRoute)
    .route("/", updatePreferencesRoute)
    .route("/", createItemRoute)
    .route("/", updateItemRoute)
    .route("/", moveItemRoute)
    .route("/", duplicateItemRoute)
    .route("/", bulkItemsRoute)
    .route("/", smartAddRoute)
    .route("/", organizeItemsRoute)
    .route("/", searchRoute)
    .route("/", createTagRoute)
    .route("/", renameTagRoute)
    .route("/", deleteTagRoute)
    .route("/", deleteItemRoute)
    .route("/", receivedInvitationsRoute)
    .route("/", acceptInvitationRoute)
    .route("/", declineInvitationRoute)
    .route("/", inviteRoute)
    .route("/", pendingInvitationsRoute)
    .route("/", cancelInvitationRoute)
    .route("/", removeCollaboratorRoute)
    .route("/", leaveListRoute)
    .route("/", stopSharingRoute)
    .route("/", addAttachmentRoute)
    .route("/", attachmentFileRoute)
    .route("/", attachmentThumbnailRoute)
    .route("/", deleteAttachmentRoute)
    .route("/", getV4ImportRoute)
    .route("/", importV4Route)
    .route("/", getActiveListsRoute)
    .route("/", setActiveListsRoute)
    .route("/", registerClientRoute)
    .route("/", oauthConsentRoute)
    .route("/", approveConsentRoute)
    .route("/", denyConsentRoute)
    .route("/", issueTokenRoute)
    .route("/", listAssistantsRoute)
    .route("/", disconnectAssistantRoute)
    .route("/", mcpRoute)
    .route("/", uploadFileRoute);
}

export function openApiDocument() {
  return createApp().getOpenAPI31Document({
    openapi: "3.1.0",
    info: { title: "Tastik API", version: "1.0.0" },
  });
}
