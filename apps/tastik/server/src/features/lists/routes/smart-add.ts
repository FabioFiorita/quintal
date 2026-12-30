import type { Context } from "hono";
import {
  previewDrafts,
  itemPreviewSchema,
  smartAddResultSchema,
  smartAddSchema,
  type SmartAdd,
} from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody, requestTask } from "@quintal/api/server";
import { aiFailedCode } from "@quintal/ai/contracts";
import { AiError, generateForAccount } from "@quintal/ai/server";
import { reportRequestError } from "@quintal/integrations/server";
import { smartAddRequest } from "../ai.ts";
import { addItems, listWithRoomForItems, tagIdNamed } from "../domain.ts";
import {
  type TastikEnv,
  aiErrors,
  errors,
  listParams,
  listRoutes,
  requireListChange,
  requireSubscribed,
} from "../../../http/routes.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/items/smart-add-v1",
  request: { params: listParams, body: jsonBody(smartAddSchema) },
  responses: {
    201: {
      description:
        "The note's items added at the end of the list, or one item holding the note when the model couldn't read it",
      content: { "application/json": { schema: smartAddResultSchema } },
    },
    ...errors(400, 401, 402, 404, 409, 503),
    ...aiErrors(429),
  },
});

const previewRoute = createRoute({
  method: "post",
  path: "/lists/{listId}/items/preview-v1",
  request: route.request,
  responses: {
    200: {
      description: "Editable suggestions without writing any list items",
      content: { "application/json": { schema: itemPreviewSchema } },
    },
    ...errors(400, 401, 402, 404, 409, 503),
    ...aiErrors(429),
  },
});

async function propose(context: Context<TastikEnv>, listId: string, input: SmartAdd) {
  const { lists } = context.var;
  const { list, tags } = await listWithRoomForItems(lists, listId, input.tagId);
  const answer = await generateForAccount(
    context.env.ai,
    lists.accountId,
    smartAddRequest(list, tags, input.note),
  ).catch((error: unknown) => {
    if (!(error instanceof AiError) || error.code !== aiFailedCode) throw error;
    reportRequestError(context.env.reporting, requestTask(context), error);
    return undefined;
  });
  return { lists, preview: previewDrafts(list.kind, input, answer?.items, tagIdNamed(tags)) };
}

export const smartAddRoute = listRoutes(requireListChange("paid"), requireSubscribed)
  .openapi(previewRoute, async (context) => {
    const { listId } = context.req.valid("param");
    const { preview } = await propose(context, listId, context.req.valid("json"));
    return context.json(preview, 200);
  })
  .openapi(route, async (context) => {
    const { listId } = context.req.valid("param");
    const { lists, preview } = await propose(context, listId, context.req.valid("json"));
    const items = await addItems(lists, listId, preview.items);
    return context.json({ ...preview, items }, 201);
  });
