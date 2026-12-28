import { createRoute } from "@hono/zod-openapi";
import { askHistorySchema, historyAnswerSchema, historySchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, topicParams } from "../../routes.ts";
import { askHistory, historyOf } from "./ask.ts";

const ask = createRoute({
  method: "post",
  path: "/topics/{topicId}/history/ask",
  description:
    "Asks a fresh agent that can only read. Every citation it gives is checked in Git. Without an agent, the commits that match the question come back instead.",
  request: { params: topicParams, body: jsonBody(askHistorySchema) },
  responses: { ...answer("The answer", historyAnswerSchema), ...errors(400, 401, 404, 409) },
});

const list = createRoute({
  method: "get",
  path: "/topics/{topicId}/history",
  request: { params: topicParams },
  responses: {
    ...answer("What was asked before, newest first", historySchema),
    ...errors(400, 401, 404),
  },
});

export const historyRoutes = daemonRoutes()
  .openapi(ask, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await askHistory(context.env, topicId, context.req.valid("json")), 200);
  })
  .openapi(list, (context) => {
    const { topicId } = context.req.valid("param");
    return context.json({ history: historyOf(context.env, topicId) }, 200);
  });
