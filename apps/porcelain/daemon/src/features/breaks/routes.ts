import { createRoute } from "@hono/zod-openapi";
import { pickBreaksSchema, pickedBreaksSchema, saveBreaksSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, topicParams } from "../../routes.ts";
import { pickBreaks, saveBreaks } from "./breaks.ts";

const pick = createRoute({
  method: "post",
  path: "/topics/{topicId}/breaks/pick",
  description:
    "Asks a fresh agent that can only read which lines to break. Nothing is broken here: the CLI runs the tests, so no request to the daemon can run a command.",
  request: { params: topicParams, body: jsonBody(pickBreaksSchema) },
  responses: {
    ...answer("The lines to break", pickedBreaksSchema),
    ...errors(400, 401, 404, 409),
  },
});

const save = createRoute({
  method: "put",
  path: "/topics/{topicId}/breaks",
  description: "Replaces what the tests noticed, for the topic's current commit only.",
  request: { params: topicParams, body: jsonBody(saveBreaksSchema) },
  responses: { 204: { description: "Saved" }, ...errors(400, 401, 404, 409) },
});

export const breakRoutes = daemonRoutes()
  .openapi(pick, async (context) => {
    const { topicId } = context.req.valid("param");
    const { command } = context.req.valid("json");
    return context.json(await pickBreaks(context.env, topicId, command), 200);
  })
  .openapi(save, async (context) => {
    const { topicId } = context.req.valid("param");
    await saveBreaks(context.env, topicId, context.req.valid("json"));
    return context.body(null, 204);
  });
