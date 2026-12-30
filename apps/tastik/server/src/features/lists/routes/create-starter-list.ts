import { createStarterListSchema, listDetailSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { createStarterList } from "../domain.ts";
import { errors, listRoutes, requireSubscribed } from "../../../http/routes.ts";

const route = createRoute({
  method: "post",
  path: "/lists/starter",
  request: { body: jsonBody(createStarterListSchema) },
  responses: {
    201: {
      description:
        "The account's starter list from the first run, made once: a repeat returns the list made first",
      content: { "application/json": { schema: listDetailSchema } },
    },
    ...errors(400, 401, 402, 409, 429, 503),
  },
});

export const createStarterListRoute = listRoutes(requireSubscribed).openapi(
  route,
  async (context) => {
    const { items, ...list } = context.req.valid("json");
    return context.json(await createStarterList(context.var.lists, list, items), 201);
  },
);
