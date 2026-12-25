import { isV4FreeKind, listSchema, updateListSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { contextToChange, updateList } from "../domain.ts";
import { errors, listParams, listRoutes } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/lists/{listId}",
  request: { params: listParams, body: jsonBody(updateListSchema) },
  responses: {
    200: {
      description: "List renamed or changed",
      content: { "application/json": { schema: listSchema } },
    },
    ...errors(400, 401, 402, 403, 404, 429, 503),
  },
});

export const updateListRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const changes = context.req.valid("json");
  return context.json(
    await updateList(
      await contextToChange(
        context.var.lists,
        listId,
        changes.kind && !isV4FreeKind(changes.kind) ? "paid" : "edit",
      ),
      listId,
      changes,
    ),
    200,
  );
});
