import { createRoute } from "@hono/zod-openapi";
import {
  fileSchema,
  findPatternsSchema,
  patternFileSchema,
  patternsOfProjectSchema,
  startThreadSchema,
  threadStartedSchema,
  threadStarterSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, projectParams } from "../../routes.ts";
import { findPatterns, patternFile, patternsOf } from "./patterns.ts";

const read = createRoute({
  method: "get",
  path: "/projects/{projectId}/patterns",
  request: { params: projectParams },
  responses: {
    ...answer("Code that does the same job, grouped by how it is made", patternsOfProjectSchema),
    ...errors(400, 401, 404, 409),
  },
});

const find = createRoute({
  method: "post",
  path: "/projects/{projectId}/patterns",
  description:
    "Starts a fresh agent that can only read and sorts one part's repeated code by how it is made, then another that tries to prove it wrong. It takes minutes, so the answer comes at once and the patterns show when they are ready. They replace the ones that part had. Without a part, one agent lists the places to look, from the names of the files.",
  request: { params: projectParams, body: jsonBody(findPatternsSchema) },
  responses: { 204: { description: "Started" }, ...errors(400, 401, 404) },
});

const file = createRoute({
  method: "get",
  path: "/projects/{projectId}/patterns/file",
  description: "One file that the patterns of a part name, as it was when they were read.",
  request: { params: projectParams, query: patternFileSchema },
  responses: { ...answer("The file", fileSchema), ...errors(400, 401, 403, 404, 409, 413) },
});

const starter = createRoute({
  method: "get",
  path: "/projects/{projectId}/threads",
  request: { params: projectParams },
  responses: {
    ...answer("Whether T3 Code can start a thread here, and as whom", threadStarterSchema),
    ...errors(400, 401, 404),
  },
});

const startThread = createRoute({
  method: "post",
  path: "/projects/{projectId}/threads",
  description:
    "Starts a thread in T3 Code with the agent and account that were chosen for the project, and never with another.",
  request: { params: projectParams, body: jsonBody(startThreadSchema) },
  responses: { ...answer("Whether it started", threadStartedSchema), ...errors(400, 401, 404) },
});

export const patternsRoutes = daemonRoutes()
  .openapi(read, async ({ env, req, json }) =>
    json(await patternsOf(env, req.valid("param").projectId), 200),
  )
  .openapi(find, ({ env, req, body }) => {
    findPatterns(env, req.valid("param").projectId, req.valid("json"));
    return body(null, 204);
  })
  .openapi(file, async ({ env, req, json }) =>
    json(await patternFile(env, req.valid("param").projectId, req.valid("query")), 200),
  )
  .openapi(starter, async ({ env, req, json }) =>
    json(
      { starter: await env.threads.starter(env.store.project(req.valid("param").projectId)) },
      200,
    ),
  )
  .openapi(startThread, async ({ env, req, json }) =>
    json(
      {
        started: await env.threads.start(
          env.store.project(req.valid("param").projectId),
          req.valid("json"),
        ),
      },
      200,
    ),
  );
