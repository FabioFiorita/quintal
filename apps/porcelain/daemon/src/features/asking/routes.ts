import { createRoute } from "@hono/zod-openapi";
import { askForReviewSchema, deliverySchema, unreviewedSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, projectParams, topicParams } from "../../routes.ts";
import { askAgain, askForReview } from "../../actions/ask.ts";
import { unreviewedIn } from "./unreviewed.ts";

const list = createRoute({
  method: "get",
  path: "/projects/{projectId}/unreviewed",
  description:
    "The person's open pull requests and recent worktrees that have no review yet, each with the threads that worked on it.",
  request: { params: projectParams },
  responses: {
    ...answer("The changes without a review", unreviewedSchema),
    ...errors(400, 401, 404, 409),
  },
});

const ask = createRoute({
  method: "post",
  path: "/projects/{projectId}/ask",
  description:
    "Starts the review of a change and asks the agent that built it to write it. The text always comes back, so a person can paste it when no agent took it.",
  request: { params: projectParams, body: jsonBody(askForReviewSchema) },
  responses: {
    ...answer("The message and whether the agent took it", deliverySchema),
    ...errors(400, 401, 404, 409),
  },
});

const again = createRoute({
  method: "post",
  path: "/topics/{topicId}/ask",
  description: "Asks the review's agent to write it, or to bring it up to date.",
  request: { params: topicParams },
  responses: {
    ...answer("The message and whether the agent took it", deliverySchema),
    ...errors(400, 401, 404, 409),
  },
});

export const askingRoutes = daemonRoutes()
  .openapi(list, async (context) => {
    const { projectId } = context.req.valid("param");
    return context.json(await unreviewedIn(context.env, projectId), 200);
  })
  .openapi(ask, async (context) => {
    const { projectId } = context.req.valid("param");
    return context.json(await askForReview(context.env, projectId, context.req.valid("json")), 200);
  })
  .openapi(again, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await askAgain(context.env, topicId), 200);
  });
