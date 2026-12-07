import { createStarterListSchema, listDetailSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { createStarterList } from "../domain.ts";
import { errorResponses, listRoutes, listsContext } from "./shared.ts";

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
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const createStarterListRoute = listRoutes().openapi(route, async (context) => {
  const { items, ...list } = context.req.valid("json");
  return context.json(
    await createStarterList(await listsContext(context, "subscribed"), list, items),
    201,
  );
});
