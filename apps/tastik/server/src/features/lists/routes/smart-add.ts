import {
  firstSmartAddDrafts,
  itemFromDraft,
  noteAsItem,
  smartAddResultSchema,
  smartAddSchema,
} from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { aiFailedCode } from "@quintal/ai/contracts";
import { AiError, generateForAccount } from "@quintal/ai/server";
import { requireSubscription, subscriptionsContext } from "@quintal/subscriptions/server";
import { smartAddRequest } from "../ai.ts";
import { addItems, listWithRoomForItems, tagIdNamed } from "../domain.ts";
import {
  aiContext,
  aiErrorResponses,
  errorResponses,
  listParams,
  listRoutes,
  listChangeContext,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/items/smart-add-openai-v1",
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

export const smartAddRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const { note } = context.req.valid("json");
  const lists = await listChangeContext(context, listId, "paid");
  await requireSubscription(subscriptionsContext(context.env), lists.accountId);
  const { list, tags } = await listWithRoomForItems(lists, listId);
  const answer = await generateForAccount(
    aiContext(context),
    lists.accountId,
    smartAddRequest(list, tags, note),
  ).catch((error: unknown) => {
    if (error instanceof AiError && error.code === aiFailedCode) return undefined;
    throw error;
  });
  const first = answer ? firstSmartAddDrafts(answer.items) : undefined;
  const items = await addItems(
    lists,
    listId,
    first
      ? first.drafts.map((draft) => itemFromDraft(list.kind, draft, tagIdNamed(tags)))
      : [noteAsItem(list.kind, note)],
  );
  return context.json({ items, fallback: first === undefined, cut: first?.cut ?? false }, 201);
});
