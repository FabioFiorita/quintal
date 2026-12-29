import { createRoute, z } from "@hono/zod-openapi";
import {
  askSchema,
  commitDetailSchema,
  commitShaSchema,
  conversationSchema,
  fileSchema,
  repoFileSchema,
  shownConversationSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, projectParams } from "../../routes.ts";
import { ask, askAgain } from "./ask.ts";
import { conversationOf, projectCommit, projectFile, startConversation } from "./conversations.ts";

const asked = { 204: { description: "Asked. The conversation changes when the answer is there." } };

const read = createRoute({
  method: "get",
  path: "/projects/{projectId}/conversation",
  description:
    "The project's latest conversation, the same one in each of its reviews. Its lines are found again in the review's code, or in the default branch without one.",
  request: { params: projectParams, query: z.object({ topicId: z.uuid().optional() }) },
  responses: {
    ...answer("The conversation", shownConversationSchema),
    ...errors(400, 401, 404, 409),
  },
});

const start = createRoute({
  method: "post",
  path: "/projects/{projectId}/conversations",
  description: "Starts a new conversation. The earlier ones stay on this machine.",
  request: { params: projectParams },
  responses: { ...answer("The conversation", conversationSchema), ...errors(400, 401, 404) },
});

const add = createRoute({
  method: "post",
  path: "/projects/{projectId}/questions",
  description: "Asks a fresh agent that can only read, never the one that built a change.",
  request: { params: projectParams, body: jsonBody(askSchema) },
  responses: { ...asked, ...errors(400, 401, 404, 409) },
});

const again = createRoute({
  method: "post",
  path: "/projects/{projectId}/questions/{questionId}/retry",
  request: { params: projectParams.extend({ questionId: z.uuid() }) },
  responses: { ...asked, ...errors(400, 401, 404, 409) },
});

const file = createRoute({
  method: "get",
  path: "/projects/{projectId}/file",
  request: {
    params: projectParams,
    query: z.object({ path: repoFileSchema, commit: commitShaSchema.optional() }),
  },
  responses: {
    ...answer("The file in that commit, or on the default branch", fileSchema),
    ...errors(400, 401, 403, 404, 409, 413),
  },
});

const commit = createRoute({
  method: "get",
  path: "/projects/{projectId}/commits/{sha}",
  request: { params: projectParams.extend({ sha: commitShaSchema }) },
  responses: {
    ...answer("The commit and its changes", commitDetailSchema),
    ...errors(400, 401, 404, 409),
  },
});

export const conversationRoutes = daemonRoutes()
  .openapi(read, async (context) => {
    const { projectId } = context.req.valid("param");
    const { topicId } = context.req.valid("query");
    return context.json(await conversationOf(context.env, projectId, topicId), 200);
  })
  .openapi(start, (context) =>
    context.json(startConversation(context.env, context.req.valid("param").projectId), 200),
  )
  .openapi(add, async (context) => {
    await ask(context.env, context.req.valid("param").projectId, context.req.valid("json"));
    return context.body(null, 204);
  })
  .openapi(again, async (context) => {
    const { projectId, questionId } = context.req.valid("param");
    await askAgain(context.env, projectId, questionId);
    return context.body(null, 204);
  })
  .openapi(file, async (context) => {
    const { projectId } = context.req.valid("param");
    return context.json(await projectFile(context.env, projectId, context.req.valid("query")), 200);
  })
  .openapi(commit, async (context) => {
    const { projectId, sha } = context.req.valid("param");
    return context.json(await projectCommit(context.env, projectId, sha), 200);
  });
