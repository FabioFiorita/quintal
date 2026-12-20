import { renameTagSchema, tagSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { renameTag } from "../domain.ts";
import { errorResponses, listRoutes, requireListChange, tagParams } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/lists/{listId}/tags/{tagId}",
  request: { params: tagParams, body: jsonBody(renameTagSchema) },
  responses: {
    200: { description: "Tag renamed", content: { "application/json": { schema: tagSchema } } },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
    429: errorResponses[429],
    409: errorResponses[409],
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
