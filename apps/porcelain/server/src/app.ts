import { OpenAPIHono } from "@hono/zod-openapi";
import { desktopOrigin } from "@porcelain/contracts";
import appVersion from "@porcelain/contracts/app-version.json" with { type: "json" };
import { resetPasswordPage, resetPasswordRoute } from "@quintal/auth/server";
import { accountApp, type AccountAppDependencies } from "@quintal/server";
import type { CloudDependencies } from "./features/accounts/routes/shared.ts";
import { listMachinesRoute } from "./features/machines/routes/list-machines.ts";
import { removeMachineRoute } from "./features/machines/routes/remove-machine.ts";
import { saveMachineRoute } from "./features/machines/routes/save-machine.ts";
import { readPreferencesRoute } from "./features/preferences/routes/read-preferences.ts";
import { savePreferencesRoute } from "./features/preferences/routes/save-preferences.ts";
import { listSyncedTopicsRoute } from "./features/synced-topics/routes/list-synced-topics.ts";
import { removeSyncedProjectRoute } from "./features/synced-topics/routes/remove-synced-project.ts";
import { saveSyncedTopicRoute } from "./features/synced-topics/routes/save-synced-topic.ts";
import { porcelain } from "./product.ts";

export function createApp() {
  const site = new OpenAPIHono<{ Bindings: CloudDependencies & AccountAppDependencies }>().route(
    "/",
    resetPasswordRoute(resetPasswordPage(porcelain)),
  );
  return accountApp(site, { appVersion, origins: [desktopOrigin] })
    .route("/", listMachinesRoute)
    .route("/", saveMachineRoute)
    .route("/", removeMachineRoute)
    .route("/", readPreferencesRoute)
    .route("/", savePreferencesRoute)
    .route("/", listSyncedTopicsRoute)
    .route("/", saveSyncedTopicRoute)
    .route("/", removeSyncedProjectRoute);
}
