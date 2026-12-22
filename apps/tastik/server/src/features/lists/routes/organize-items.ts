import { createRoute } from "@hono/zod-openapi";
import { aiFailedCode } from "@quintal/ai/contracts";
import { AiError, generateAllForAccount } from "@quintal/ai/server";
import { jsonBody, requestTask } from "@quintal/api/server";
import { reportRequestError } from "@quintal/integrations/server";
import {
  itemsToOrganize,
  organizedItems,
  organizedItemsSchema,
  organizeItemsSchema,
  organizeParts,
} from "@tastik/contracts";
import { organizeRequest } from "../ai.ts";
import { getList, tagIdNamed } from "../domain.ts";
import {
  aiContext,
  aiErrorResponses,
  errorResponses,
  listParams,
  listRoutes,
  requireListChange,
  requireSubscribed,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/lists/{listId}/items/organize-v1",
  request: { params: listParams, body: jsonBody(organizeItemsSchema) },
  responses: {
    200: {
      description:
        "Short names, notes, links and tags to review, without writing any list items. Starts only when this month's AI requests cover every part",
      content: { "application/json": { schema: organizedItemsSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    429: aiErrorResponses[429],
    503: aiErrorResponses[503],
  },
});

export const organizeItemsRoute = listRoutes(requireListChange("paid"), requireSubscribed).openapi(
  route,
  async (context) => {
    const { lists } = context.var;
    const list = await getList(lists, context.req.valid("param").listId);
    const parts = organizeParts(itemsToOrganize(list, context.req.valid("json")));
    if (parts.length === 0) return context.json({ changes: [], unread: 0 }, 200);
    const answers = await generateAllForAccount(
      aiContext(context),
      lists.accountId,
      parts.map((part) => organizeRequest(list, list.tags, part)),
    );
    const refusals = answers.flatMap((answer) =>
      answer.status === "rejected" ? [answer.reason as unknown] : [],
    );
    for (const refusal of refusals) {
      if (!(refusal instanceof AiError) || refusal.code !== aiFailedCode) throw refusal;
    }
    if (refusals.length === parts.length) throw refusals[0];
    for (const refusal of refusals) {
      reportRequestError(context.env.reporting, requestTask(context), refusal);
    }
    const read = answers.map((answer) =>
      answer.status === "fulfilled" ? answer.value : undefined,
    );
    return context.json(organizedItems(parts, read, tagIdNamed(list.tags)), 200);
  },
);
