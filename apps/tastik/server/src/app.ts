import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { tokenSessionHeader, twoFactorCookieHeader } from "@quintal/auth/contracts";
import { authRoute, type AuthDependencies } from "@quintal/auth/server";
import { healthSchema, type ApiError } from "@tastik/contracts";
import { ListsError } from "./features/lists/domain.ts";
import { createItemRoute } from "./features/lists/routes/create-item.ts";
import { createListRoute } from "./features/lists/routes/create-list.ts";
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
import { SubscriptionsError } from "./features/subscriptions/domain.ts";
import { getSubscriptionRoute } from "./features/subscriptions/routes/get-subscription.ts";
import { subscriptionStatus } from "./features/subscriptions/routes/shared.ts";
import { updateItemRoute } from "./features/lists/routes/update-item.ts";
import { updateListRoute } from "./features/lists/routes/update-list.ts";

const health = createRoute({
  method: "get",
  path: "/health",
  responses: {
    200: {
      description: "Server is running",
      content: { "application/json": { schema: healthSchema } },
    },
  },
});

export const desktopOrigin = "tastik://app";

export function createApp() {
  const app = new OpenAPIHono<{ Bindings: ListsDependencies & AuthDependencies }>().basePath(
    "/api",
  );
  app.use(
    cors({
      origin: [desktopOrigin],
      allowMethods: ["GET", "POST", "PATCH", "DELETE"],
      allowHeaders: ["authorization", "content-type", tokenSessionHeader, twoFactorCookieHeader],
      exposeHeaders: ["set-auth-token", twoFactorCookieHeader],
      maxAge: 600,
    }),
  );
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
      throw error;
    })
    .openapi(health, (context) => context.json({ status: "ok" as const }, 200))
    .route("/", authRoute)
    .route("/", getSubscriptionRoute)
    .route("/", listListsRoute)
    .route("/", createListRoute)
    .route("/", getListRoute)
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
    .route("/", searchRoute)
    .route("/", createTagRoute)
    .route("/", renameTagRoute)
    .route("/", deleteTagRoute)
    .route("/", deleteItemRoute);
}

export function openApiDocument() {
  return createApp().getOpenAPI31Document({
    openapi: "3.1.0",
    info: { title: "Tastik API", version: "1.0.0" },
  });
}
