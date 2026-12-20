import { itemCreatedHeader, createItemSchema, itemSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { createItem } from "../domain.ts";
import { errorResponses, listParams, listRoutes, requireListChange } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/items",
  request: { params: listParams, body: jsonBody(createItemSchema) },
  responses: {
    201: {
      description: "The new item or the current item on replay",
      headers: {
        [itemCreatedHeader]: {
          description: "Only present on the original insert, never on replay.",
          schema: { type: "string", enum: ["1"] },
        },
      },
      content: { "application/json": { schema: itemSchema } },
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

export const createItemRoute = listRoutes(requireListChange("edit")).openapi(
  route,
  async (context) => {
    const { listId } = context.req.valid("param");
    const input = context.req.valid("json");
    const { item, created } = await createItem(context.var.lists, listId, input);
    if (created) context.header(itemCreatedHeader, "1");
    return context.json(item, 201);
  },
);
