import { isV4FreeKind, listSchema, updateListSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { updateList } from "../domain.ts";
import { errorResponses, listParams, listRoutes, listChangeContext } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/lists/{listId}",
  request: { params: listParams, body: jsonBody(updateListSchema) },
  responses: {
    200: {
      description: "List renamed or changed",
      content: { "application/json": { schema: listSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    403: errorResponses[403],
    503: errorResponses[503],
    404: errorResponses[404],
    429: errorResponses[429],
  },
});

export const updateListRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const changes = context.req.valid("json");
  return context.json(
    await updateList(
      await listChangeContext(
        context,
        listId,
        changes.kind && !isV4FreeKind(changes.kind) ? "paid" : "edit",
      ),
      listId,
      changes,
    ),
    200,
  );
});
