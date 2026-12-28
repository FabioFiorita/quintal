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

export interface AccountAppDependencies extends AuthDependencies {
  reporting: ServerErrorReporting;
}

export interface ServerAppDependencies extends AccountAppDependencies, SubscriptionsDependencies {}

interface AccountAppOptions {
  appVersion: AppVersionFile;
  openToOldVersions?: readonly string[];
  origins?: readonly string[];
  exposedHeaders?: readonly string[];
}

export interface ServerAppOptions extends AccountAppOptions {
  phoneApp: Parameters<typeof appleAppSiteAssociationRoute>[0];
}

export function accountApp<Bindings extends AccountAppDependencies, Pages extends Schema>(
  site: OpenAPIHono<{ Bindings: Bindings }, Pages>,
  { appVersion, openToOldVersions = [], origins = [], exposedHeaders = [] }: AccountAppOptions,
) {
  const app = site.basePath("/api");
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
      open: [...accountRecoveryPaths, ...openToOldVersions],
    }),
  );
  return app
    .onError(answerErrors((error, task, { env }) => reportRequestError(env.reporting, task, error)))
    .route("/", healthRoute(appVersion.version))
    .route("/", authRoute);
}

export function serverApp<Bindings extends ServerAppDependencies, Pages extends Schema>(
  site: OpenAPIHono<{ Bindings: Bindings }, Pages>,
  { phoneApp, openToOldVersions = [], ...options }: ServerAppOptions,
) {
  return accountApp(site.route("/", appleAppSiteAssociationRoute(phoneApp)), {
    ...options,
    openToOldVersions: [...openToOldVersions, revenueCatWebhookPath],
  })
    .route("/", revenueCatWebhookRoute)
    .route("/", getSubscriptionRoute)
    .route("/", getSubscriptionManagementRoute);
}

export function apiDocument<RouteEnv extends Env>(app: OpenAPIHono<RouteEnv>, title: string) {
  return app.getOpenAPI31Document({ openapi: "3.1.0", info: { title, version: "1.0.0" } });
}
