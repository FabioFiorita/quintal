import {
  apiErrorWithAiSchema,
  draftMedicinesSchema,
  draftsFromReading,
  medicineDraftsSchema,
  messageReadingRequest,
  photoReadingRequest,
} from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { generateForAccount, type AiContext } from "@quintal/ai/server";
import { describeErrors, jsonBody } from "@quintal/api/server";
import { matchCatalog } from "../domain.ts";
import { capshugRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/drafts",
  description:
    "Reads a message or a photo with AI and answers one draft per medicine found, each matched against the medicine catalog by its name and strength. A message can carry the medicines its conversation has put together so far, and then the answer holds only what the message adds, changes or removes. Neither the message nor a medicine is saved; the phone creates each medicine after the person confirms it.",
  request: { body: jsonBody(draftMedicinesSchema) },
  responses: {
    200: {
      description: "What the AI read, one draft per medicine",
      content: { "application/json": { schema: medicineDraftsSchema } },
    },
    ...describeErrors(apiErrorWithAiSchema, {
      400: "The input is invalid",
      401: "Not signed in",
      402: "The account has no active subscription",
      429: "Too many changes in the last minute (too_many_changes), or the account used its monthly AI requests (ai_limit_reached, with resetsAt)",
      503: "The subscription couldn't be checked (subscription_check_failed), or the AI failed (ai_failed); a failed request doesn't count against the monthly limit",
    }),
  },
});

type Read = z.output<typeof draftMedicinesSchema>;

function readWithAi(ai: AiContext, accountId: string, input: Read) {
  return "photo" in input
    ? generateForAccount(ai, accountId, photoReadingRequest(input.photo))
    : generateForAccount(ai, accountId, messageReadingRequest(input));
}

export const draftMedicinesRoute = capshugRoutes("change").openapi(route, async (context) => {
  const input = context.req.valid("json");
  const reading = await readWithAi(context.env.ai, context.var.accountId, input);
  const soFar = "soFar" in input ? input.soFar?.length : 0;
  const read = draftsFromReading(reading, soFar);
  return context.json(
    { ...read, drafts: await matchCatalog(context.env.catalog, read.drafts, input.region) },
    200,
  );
});
