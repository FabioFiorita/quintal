import type { OpenAPIHono } from "@hono/zod-openapi";
import { appVersionHeader, type AppVersionFile } from "@quintal/api/contracts";
import { answerErrors, healthRoute, requireAppVersion } from "@quintal/api/server";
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
import { reportRequestError, type ServerErrorReporting } from "@quintal/integrations/server";
import {
  getSubscriptionManagementRoute,
  getSubscriptionRoute,
  revenueCatWebhookPath,
  revenueCatWebhookRoute,
  type SubscriptionsDependencies,
} from "@quintal/subscriptions/server";
import type { Env, Schema } from "hono";
import { cors } from "hono/cors";

export interface ServerAppDependencies extends AuthDependencies, SubscriptionsDependencies {
  reporting: ServerErrorReporting;
}

export interface ServerAppOptions {
  appVersion: AppVersionFile;
  phoneApp: Parameters<typeof appleAppSiteAssociationRoute>[0];
  openToOldVersions?: readonly string[];
  origins?: readonly string[];
  exposedHeaders?: readonly string[];
}

export function serverApp<Bindings extends ServerAppDependencies, Pages extends Schema>(
  site: OpenAPIHono<{ Bindings: Bindings }, Pages>,
  {
    appVersion,
    phoneApp,
    openToOldVersions = [],
    origins = [],
    exposedHeaders = [],
  }: ServerAppOptions,
) {
  const app = site.route("/", appleAppSiteAssociationRoute(phoneApp)).basePath("/api");
  app.use(
    cors({
      origin: [...origins],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowHeaders: [
        "authorization",
        "content-type",
        tokenSessionHeader,
        twoFactorCookieHeader,
        appVersionHeader,
      ],
      exposeHeaders: ["set-auth-token", twoFactorCookieHeader, ...exposedHeaders],
      maxAge: 600,
    }),
  );
  app.use(
    requireAppVersion(appVersion, {
      open: [...accountRecoveryPaths, ...openToOldVersions, revenueCatWebhookPath],
    }),
  );
  return app
    .onError(answerErrors((error, task, { env }) => reportRequestError(env.reporting, task, error)))
    .route("/", healthRoute(appVersion.version))
    .route("/", authRoute)
    .route("/", revenueCatWebhookRoute)
    .route("/", getSubscriptionRoute)
    .route("/", getSubscriptionManagementRoute);
}

export function apiDocument<RouteEnv extends Env>(app: OpenAPIHono<RouteEnv>, title: string) {
  return app.getOpenAPI31Document({ openapi: "3.1.0", info: { title, version: "1.0.0" } });
}
