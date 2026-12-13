import {
  apiErrorSchema,
  draftMedicinesSchema,
  draftsFromReading,
  medicineDraftsSchema,
  medicineReadingRequest,
} from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { generateForAccount } from "@quintal/ai/server";
import { describeErrors, jsonBody } from "@quintal/api/server";
import { matchCatalog } from "../domain.ts";
import { medicineRoutes, signedInAccess } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/drafts",
  description:
    "Reads a sentence or a photo with AI and answers one draft per medicine found, each matched against the medicine catalog by its name and strength. A phone whose own AI already read the medicines sends those drafts instead, and the server only matches them against the catalog. Nothing is saved; the phone creates each medicine after the person confirms it.",
  request: { body: jsonBody(draftMedicinesSchema) },
  responses: {
    200: {
      description: "What the AI read, one draft per medicine",
      content: { "application/json": { schema: medicineDraftsSchema } },
    },
    ...describeErrors(apiErrorSchema, {
      400: "The input is invalid",
      401: "Not signed in",
      402: "The account has no active subscription",
      429: "Too many changes in the last minute (too_many_changes), or the account used its monthly AI requests (ai_limit_reached, with resetsAt)",
      503: "The subscription couldn't be checked (subscription_check_failed), or the AI failed (ai_failed); a failed request doesn't count against the monthly limit",
    }),
  },
});

export const draftMedicinesRoute = medicineRoutes().openapi(route, async (context) => {
  const accountId = await signedInAccess(context, "change");
  const input = context.req.valid("json");
  const { drafts } =
    "drafts" in input
      ? {
          drafts: input.drafts.map((draft) => ({
            ...draft,
            activeIngredient: null,
            catalogCode: null,
          })),
        }
      : draftsFromReading(
          await generateForAccount(context.env.ai, accountId, medicineReadingRequest(input)),
        );
  return context.json(
    { drafts: await matchCatalog(context.env.catalog, drafts, input.region) },
    200,
  );
});
