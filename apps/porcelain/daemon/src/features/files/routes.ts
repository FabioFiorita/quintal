import { createRoute } from "@hono/zod-openapi";
import {
  acceptLayoutSchema,
  askFilesSchema,
  chooseFileSchema,
  fileLayoutSchema,
  filesFoundSchema,
  suggestedLayoutSchema,
  suggestLayoutSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, projectParams, topicParams } from "../../routes.ts";
import { askFiles } from "./ask.ts";
import { acceptLayout, chooseFile, suggestLayout } from "./layout.ts";

const ask = createRoute({
  method: "post",
  path: "/topics/{topicId}/files/ask",
  description:
    "Asks a fresh agent that can only read where something is, in every folder, hidden ones too. A place counts only when Git lists the file and the line says what the agent quoted.",
  request: { params: topicParams, body: jsonBody(askFilesSchema) },
  responses: { ...answer("The best places", filesFoundSchema), ...errors(400, 401, 404, 409) },
});

const layout = createRoute({
  method: "get",
  path: "/projects/{projectId}/files",
  description:
    "Which files come first and which stay out of the list. It never leaves this machine, not even for a synced project.",
  request: { params: projectParams },
  responses: { ...answer("The project's list", fileLayoutSchema), ...errors(400, 401, 404) },
});

const choose = createRoute({
  method: "put",
  path: "/projects/{projectId}/files/choice",
  request: { params: projectParams, body: jsonBody(chooseFileSchema) },
  responses: { ...answer("The project's list", fileLayoutSchema), ...errors(400, 401, 403, 404) },
});

const suggest = createRoute({
  method: "post",
  path: "/projects/{projectId}/files/suggestion",
  description:
    "Asks a fresh agent that can only read which folders to pin and hide. It leaves out what the person decided, and nothing changes until they accept.",
  request: { params: projectParams, body: jsonBody(suggestLayoutSchema) },
  responses: {
    ...answer("The list with its suggestion", suggestedLayoutSchema),
    ...errors(400, 401, 404, 409),
  },
});

const accept = createRoute({
  method: "put",
  path: "/projects/{projectId}/files/suggestion",
  request: { params: projectParams, body: jsonBody(acceptLayoutSchema) },
  responses: { ...answer("The project's list", fileLayoutSchema), ...errors(400, 401, 404) },
});

export const fileRoutes = daemonRoutes()
  .openapi(ask, async (context) => {
    const { topicId } = context.req.valid("param");
    const { question } = context.req.valid("json");
    return context.json(await askFiles(context.env, topicId, question), 200);
  })
  .openapi(layout, (context) =>
    context.json(context.env.store.fileLayout(context.req.valid("param").projectId), 200),
  )
  .openapi(choose, (context) => {
    const { projectId } = context.req.valid("param");
    return context.json(chooseFile(context.env, projectId, context.req.valid("json")), 200);
  })
  .openapi(suggest, async (context) => {
    const { projectId } = context.req.valid("param");
    return context.json(
      await suggestLayout(context.env, projectId, context.req.valid("json")),
      200,
    );
  })
  .openapi(accept, (context) => {
    const { projectId } = context.req.valid("param");
    const { accepted } = context.req.valid("json");
    return context.json(acceptLayout(context.env, projectId, accepted), 200);
  });
