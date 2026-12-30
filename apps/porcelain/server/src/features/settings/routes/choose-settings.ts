import { createRoute } from "@hono/zod-openapi";
import { reviewSettingsSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { errors, personRoutes } from "../../access/routes/shared.ts";

const answer = {
  200: {
    description: "What happens to old reviews",
    content: { "application/json": { schema: reviewSettingsSchema } },
  },
};

const read = createRoute({
  method: "get",
  path: "/settings",
  responses: { ...answer, ...errors(401) },
});

const save = createRoute({
  method: "put",
  path: "/settings",
  request: { body: jsonBody(reviewSettingsSchema) },
  responses: { ...answer, ...errors(400, 401, 429) },
});

export const settingsRoutes = personRoutes()
  .openapi(read, async ({ env, var: known, json }) =>
    json(await env.settings.read(known.accountId), 200),
  )
  .openapi(save, async ({ env, var: known, req, json }) => {
    await env.settings.save(known.accountId, req.valid("json"));
    return json(await env.settings.read(known.accountId), 200);
  });
