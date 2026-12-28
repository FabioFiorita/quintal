import { createRoute } from "@hono/zod-openapi";
import { preferencesSchema } from "@porcelain/contracts";
import { accountRoutes, errors } from "../../accounts/routes/shared.ts";
import { firstPreferences } from "../domain.ts";

const route = createRoute({
  method: "get",
  path: "/preferences",
  responses: {
    200: {
      description: "What the person chose, or the defaults",
      content: { "application/json": { schema: preferencesSchema } },
    },
    ...errors(401),
  },
});

export const readPreferencesRoute = accountRoutes().openapi(route, async (context) => {
  const chosen = await context.env.preferences.read(context.var.accountId);
  return context.json(chosen ?? firstPreferences, 200);
});
