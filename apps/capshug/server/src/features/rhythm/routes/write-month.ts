import {
  apiErrorSchema,
  rhythmMonthSchema,
  summaryMonthSchema,
  writeChapterSchema,
} from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { describeErrors, jsonBody } from "@quintal/api/server";
import { medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";
import { writeMonth } from "../domain.ts";
import { chapterLanguage, rhythmContext, sentencesWriter } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/rhythm/months/{month}/sentences",
  description:
    "Writes a month summary's sentences once in the language of Accept-Language and keeps them, as a chapter's are: the phone's sentences from Apple's model when they fit the facts, else the server's own model. A month already written answers its kept sentences. Doesn't count against the monthly AI requests and works without a subscription.",
  request: {
    params: z.object({ month: summaryMonthSchema }),
    body: jsonBody(writeChapterSchema),
  },
  responses: {
    200: {
      description: "The month with its sentences",
      content: { "application/json": { schema: rhythmMonthSchema } },
    },
    ...describeErrors(apiErrorSchema, {
      400: "The input is invalid",
      401: "Not signed in",
      404: "No summary was made for this month (month_not_found)",
      503: "The AI failed or wrote sentences that don't fit the facts (ai_failed); the phone shows the summary without them and tries again later",
    }),
  },
});

export const writeMonthRoute = medicineRoutes().openapi(route, async (context) => {
  const doses = await medicinesContext(context, "read");
  const { month } = context.req.valid("param");
  const { sentences } = context.req.valid("json");
  const language = chapterLanguage(context);
  const written = await writeMonth(
    rhythmContext(context, doses),
    month,
    language,
    sentencesWriter(context, sentences, language),
  );
  return context.json(written, 200);
});
