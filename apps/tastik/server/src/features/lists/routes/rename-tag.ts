import { renameTagSchema, tagSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { renameTag } from "../domain.ts";
import { errors, listRoutes, requireListChange, tagParams } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/lists/{listId}/tags/{tagId}",
  request: { params: tagParams, body: jsonBody(renameTagSchema) },
  responses: {
    200: { description: "Tag renamed", content: { "application/json": { schema: tagSchema } } },
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const renameTagRoute = listRoutes(requireListChange("edit")).openapi(
  route,
  async (context) => {
    const { listId, tagId } = context.req.valid("param");
    const input = context.req.valid("json");
    return context.json(await renameTag(context.var.lists, listId, tagId, input), 200);
  },
);
