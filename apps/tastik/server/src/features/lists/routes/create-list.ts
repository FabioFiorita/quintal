import { createListSchema, listSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { contextToCreate, createList } from "../domain.ts";
import { errors, listRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "post",
  path: "/lists",
  request: { body: jsonBody(createListSchema) },
  responses: {
    201: { description: "List created", content: { "application/json": { schema: listSchema } } },
    ...errors(400, 401, 402, 409, 429, 503),
  },
});

export const createListRoute = listRoutes().openapi(route, async (context) => {
  const input = context.req.valid("json");
  return context.json(
    await createList(await contextToCreate(context.var.lists, input.kind), input),
    201,
  );
});
