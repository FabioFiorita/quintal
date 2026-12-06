import { createTagSchema, tagSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { createTag } from "../domain.ts";
import { errorResponses, listParams, listRoutes, listChangeContext } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/tags",
  request: { params: listParams, body: jsonBody(createTagSchema) },
  responses: {
    201: {
      description: "Tag created; the same id sent again returns it",
      content: { "application/json": { schema: tagSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    503: errorResponses[503],
    404: errorResponses[404],
    429: errorResponses[429],
    409: errorResponses[409],
  },
});

export const createTagRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const input = context.req.valid("json");
  return context.json(
    await createTag(await listChangeContext(context, listId), listId, input),
    201,
  );
});
