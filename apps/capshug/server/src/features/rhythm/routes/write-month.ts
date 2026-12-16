import { apiErrorSchema, rhythmMonthSchema, summaryMonthSchema } from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { describeErrors } from "@quintal/api/server";
import { medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";
import { writeMonth } from "../domain.ts";
import { chapterLanguage, rhythmContext, sentencesWriter } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/rhythm/months/{month}/sentences",
  description:
    "Writes a month summary's sentences once in the language of Accept-Language and keeps them. A month already written answers its kept sentences. Doesn't count against the monthly AI requests. Generating new text for an account with imported medicines requires a subscription.",
  request: {
    params: z.object({ month: summaryMonthSchema }),
  },
  responses: {
    200: {
      description: "The month with its sentences",
      content: { "application/json": { schema: rhythmMonthSchema } },
    },
    ...describeErrors(apiErrorSchema, {
      400: "The input is invalid",
      401: "Not signed in",
      402: "Generating new text requires a subscription for this account",
      404: "No summary was made for this month (month_not_found)",
      503: "The AI failed or wrote sentences that don't fit the facts (ai_failed); the phone shows the summary without them and tries again later",
    }),
  },
});

export const writeMonthRoute = medicineRoutes().openapi(route, async (context) => {
  const doses = await medicinesContext(context, "read");
  const { month } = context.req.valid("param");
  const language = chapterLanguage(context);
  const written = await writeMonth(
    rhythmContext(context, doses),
    month,
    language,
    sentencesWriter(doses.accountId, context, language),
  );
  return context.json(written, 200);
});
