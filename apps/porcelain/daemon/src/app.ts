import { OpenAPIHono } from "@hono/zod-openapi";
import { answerErrors } from "@quintal/api/server";
import type { DaemonEnv } from "./context.ts";
import { allowOwnApps, requireConnection, requireTicket } from "./access/guard.ts";
import { sessionRoutes } from "./access/routes.ts";
import { agentRoutes } from "./features/agents/routes.ts";
import { claimRoutes } from "./features/claims/routes.ts";
import { commentRoutes } from "./features/comments/routes.ts";
import { evidenceRoutes } from "./features/evidence/routes.ts";
import { fileRoutes } from "./features/files/routes.ts";
import { historyRoutes } from "./features/history/routes.ts";
import { liveRoutes } from "./features/live/routes.ts";
import { healthRoutes, machineRoutes } from "./features/machine/routes.ts";
import { mediaRoutes } from "./features/media/routes.ts";
import { projectRoutes } from "./features/projects/routes.ts";
import { repositoryRoutes } from "./features/repository/routes.ts";
import { syncRoutes } from "./features/sync/routes.ts";
import { topicRoutes } from "./features/topics/routes.ts";

export function createDaemonApp() {
  const app = new OpenAPIHono<DaemonEnv>().basePath("/api");
  app.onError(answerErrors((error, task) => console.error(`${task} failed`, error)));

  const media = new OpenAPIHono<DaemonEnv>();
  media.use("/:ticket/topics/:topicId/*", requireTicket);
  media.route("/:ticket", mediaRoutes);
  app.route("/tickets", media);

  app.use(allowOwnApps);
  app.route("/", healthRoutes);
  app.use(requireConnection);
  app.route("/", mediaRoutes);
  return app
    .route("/", sessionRoutes)
    .route("/", machineRoutes)
    .route("/", projectRoutes)
    .route("/", topicRoutes)
    .route("/", claimRoutes)
    .route("/", commentRoutes)
    .route("/", evidenceRoutes)
    .route("/", historyRoutes)
    .route("/", agentRoutes)
    .route("/", repositoryRoutes)
    .route("/", fileRoutes)
    .route("/", syncRoutes)
    .route("/", liveRoutes);
}
