import { createListSchema, listSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { createList } from "../domain.ts";
import { errorResponses, json, listRoutes, listsContext } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists",
  request: { body: json(createListSchema) },
  responses: {
    201: { description: "List created", content: { "application/json": { schema: listSchema } } },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    429: errorResponses[429],
    409: errorResponses[409],
  },
});

export const createListRoute = listRoutes().openapi(route, async (context) => {
  const input = context.req.valid("json");
  return context.json(await createList(await listsContext(context), input), 201);
});
