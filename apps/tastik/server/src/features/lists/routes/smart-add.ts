import type { Context } from "hono";
import {
  previewDrafts,
  itemPreviewSchema,
  smartAddResultSchema,
  smartAddSchema,
} from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { aiFailedCode } from "@quintal/ai/contracts";
import { AiError, generateForAccount } from "@quintal/ai/server";
import { reportRequestError } from "@quintal/integrations/server";
import { requireSubscription, subscriptionsContext } from "@quintal/subscriptions/server";
import { smartAddRequest } from "../ai.ts";
import { addItems, listWithRoomForItems, tagIdNamed } from "../domain.ts";
import {
  type ListsEnv,
  aiContext,
  aiErrorResponses,
  errorResponses,
  listParams,
  listRoutes,
  listChangeContext,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/items/smart-add-claude-v1",
  request: { params: listParams, body: jsonBody(smartAddSchema) },
  responses: {
    201: {
      description:
        "The note's items added at the end of the list, or one item holding the note when the model couldn't read it",
      content: { "application/json": { schema: smartAddResultSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    409: errorResponses[409],
    429: aiErrorResponses[429],
    503: errorResponses[503],
  },
});

const previewRoute = createRoute({
  method: "post",
  path: "/lists/{listId}/items/preview-claude-v1",
  request: route.request,
  responses: {
    200: {
      description: "Editable suggestions without writing any list items",
      content: { "application/json": { schema: itemPreviewSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    409: errorResponses[409],
    429: aiErrorResponses[429],
    503: errorResponses[503],
  },
});

async function propose(context: Context<ListsEnv>, listId: string, note: string) {
  const lists = await listChangeContext(context, listId, "paid");
  await requireSubscription(subscriptionsContext(context.env), lists.accountId);
  const { list, tags } = await listWithRoomForItems(lists, listId);
  const answer = await generateForAccount(
    aiContext(context),
    lists.accountId,
    smartAddRequest(list, tags, note),
  ).catch((error: unknown) => {
    if (!(error instanceof AiError) || error.code !== aiFailedCode) throw error;
    reportRequestError(context.env.reporting, context.req, error);
    return undefined;
  });
  return { lists, preview: previewDrafts(list.kind, note, answer?.items, tagIdNamed(tags)) };
}

export const smartAddRoute = listRoutes()
  .openapi(previewRoute, async (context) => {
    const { listId } = context.req.valid("param");
    const { preview } = await propose(context, listId, context.req.valid("json").note);
    return context.json(preview, 200);
  })
  .openapi(route, async (context) => {
    const { listId } = context.req.valid("param");
    const { lists, preview } = await propose(context, listId, context.req.valid("json").note);
    const items = await addItems(lists, listId, preview.items);
    return context.json({ ...preview, items }, 201);
  });
