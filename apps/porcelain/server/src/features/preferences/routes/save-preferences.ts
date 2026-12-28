import { createRoute } from "@hono/zod-openapi";
import { preferencesSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { accountRoutes, errors } from "../../accounts/routes/shared.ts";

const route = createRoute({
  method: "put",
  path: "/preferences",
  request: { body: jsonBody(preferencesSchema) },
  responses: {
    200: {
      description: "The preferences as saved",
      content: { "application/json": { schema: preferencesSchema } },
    },
    ...errors(400, 401, 429),
  },
});

export const savePreferencesRoute = accountRoutes().openapi(route, async (context) => {
  const chosen = context.req.valid("json");
  await context.env.preferences.save(context.var.accountId, chosen);
  return context.json(chosen, 200);
});
