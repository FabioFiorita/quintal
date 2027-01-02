import { createRoute, z } from "@hono/zod-openapi";
import { fileSchema, projectTreeSchema, repoFileSchema } from "@porcelain/contracts";
import { answer, daemonRoutes, errors, projectParams } from "../../routes.ts";
import { projectFile, projectTree } from "./files.ts";

const tree = createRoute({
  method: "get",
  path: "/projects/{projectId}/tree",
  description:
    "The files of the main checkout, without what Git ignores, and where its open reviews are.",
  request: { params: projectParams },
  responses: { ...answer("Their paths", projectTreeSchema), ...errors(400, 401, 404, 409) },
});

const file = createRoute({
  method: "get",
  path: "/projects/{projectId}/file",
  description: "One of those files. A file that Git ignores isn't there.",
  request: { params: projectParams, query: z.object({ path: repoFileSchema }) },
  responses: { ...answer("The file", fileSchema), ...errors(400, 401, 403, 404, 409, 413) },
});

export const codeRoutes = daemonRoutes()
  .openapi(tree, async ({ env, req, json }) =>
    json(await projectTree(env, req.valid("param").projectId), 200),
  )
  .openapi(file, async ({ env, req, json }) =>
    json(await projectFile(env, req.valid("param").projectId, req.valid("query").path), 200),
  );
