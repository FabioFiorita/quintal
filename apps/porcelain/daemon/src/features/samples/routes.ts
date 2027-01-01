import { createRoute } from "@hono/zod-openapi";
import {
  fileSchema,
  lookedSchema,
  lookSchema,
  repoFileSchema,
  samplesOfProjectSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, projectParams } from "../../routes.ts";
import { lookAtProject, sampledFile, samplesOf } from "./samples.ts";

const read = createRoute({
  method: "get",
  path: "/projects/{projectId}/samples",
  request: { params: projectParams },
  responses: {
    ...answer("Real code that shows how the project is made", samplesOfProjectSchema),
    ...errors(400, 401, 404, 409),
  },
});

const look = createRoute({
  method: "post",
  path: "/projects/{projectId}/samples",
  description:
    "Asks a fresh agent that can only read to choose samples of one part, from the last commit of the main checkout. They replace the ones that part had.",
  request: { params: projectParams, body: jsonBody(lookSchema) },
  responses: { ...answer("Whether it answered", lookedSchema), ...errors(400, 401, 404, 409) },
});

const file = createRoute({
  method: "get",
  path: "/projects/{projectId}/samples/file",
  description: "One file that the samples of a part name, as it was when they were chosen.",
  request: { params: projectParams, query: lookSchema.extend({ path: repoFileSchema }) },
  responses: { ...answer("The file", fileSchema), ...errors(400, 401, 403, 404, 409, 413) },
});

export const samplesRoutes = daemonRoutes()
  .openapi(read, async ({ env, req, json }) =>
    json(await samplesOf(env, req.valid("param").projectId), 200),
  )
  .openapi(look, async ({ env, req, json }) =>
    json(await lookAtProject(env, req.valid("param").projectId, req.valid("json").area), 200),
  )
  .openapi(file, async ({ env, req, json }) =>
    json(await sampledFile(env, req.valid("param").projectId, req.valid("query")), 200),
  );
