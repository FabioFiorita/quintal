import { OpenAPIHono } from "@hono/zod-openapi";
import { answerErrors } from "@quintal/api/server";
import { requireReviews, requireToken } from "./access/guard.ts";
import type { DaemonEnv } from "./context.ts";
import { accountRoutes } from "./features/account/routes.ts";
import { agentRoutes } from "./features/agents/routes.ts";
import { askingRoutes } from "./features/asking/routes.ts";
import { claimRoutes } from "./features/claims/routes.ts";
import { codeRoutes } from "./features/code/routes.ts";
import { commentRoutes } from "./features/comments/routes.ts";
import { evidenceRoutes } from "./features/evidence/routes.ts";
import { fileRoutes } from "./features/files/routes.ts";
import { healthRoutes, machineRoutes } from "./features/machine/routes.ts";
import { patternsRoutes } from "./features/patterns/routes.ts";
import { projectRoutes } from "./features/projects/routes.ts";
import { repositoryRoutes } from "./features/repository/routes.ts";
import { topicRoutes } from "./features/topics/routes.ts";

export function createDaemonApp() {
  const app = new OpenAPIHono<DaemonEnv>().basePath("/api");
  app.onError(answerErrors((error, task) => console.error(`${task} failed`, error)));
  app.route("/", healthRoutes);
  app.use(requireToken);
  app.route("/", accountRoutes);
  app.route("/", machineRoutes);
  app.use(requireReviews);
  return app
    .route("/", projectRoutes)
    .route("/", codeRoutes)
    .route("/", patternsRoutes)
    .route("/", topicRoutes)
    .route("/", claimRoutes)
    .route("/", commentRoutes)
    .route("/", evidenceRoutes)
    .route("/", fileRoutes)
    .route("/", agentRoutes)
    .route("/", askingRoutes)
    .route("/", repositoryRoutes);
}
