import {
  apiErrorSchema,
  chapterMilestoneSchema,
  chapterSentences,
  chapterWritingRequest,
  rhythmChapterSchema,
  writeChapterSchema,
} from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { AiError } from "@quintal/ai/server";
import { describeErrors, jsonBody } from "@quintal/api/server";
import { medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";
import { writeChapter } from "../domain.ts";
import { chapterLanguage, rhythmContext } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/rhythm/chapters/{milestone}/sentences",
  description:
    "Writes a chapter's sentences once in the language of Accept-Language and keeps them. The phone sends what Apple's model wrote; when it sends null, or sentences that don't fit the facts, the server writes them with its own model. A sentence that uses a number not in its fact is refused. A chapter already written answers its kept sentences without writing again. Doesn't count against the monthly AI requests and works without a subscription.",
  request: {
    params: z.object({ milestone: z.coerce.number().pipe(chapterMilestoneSchema) }),
    body: jsonBody(writeChapterSchema),
  },
  responses: {
    200: {
      description: "The chapter with its sentences",
      content: { "application/json": { schema: rhythmChapterSchema } },
    },
    ...describeErrors(apiErrorSchema, {
      400: "The input is invalid",
      401: "Not signed in",
      404: "The account hasn't opened this chapter (chapter_not_found)",
      503: "The AI failed or wrote sentences that don't fit the facts (ai_failed); the phone shows the facts as plain lines and tries again later",
    }),
  },
});

export const writeChapterRoute = medicineRoutes().openapi(route, async (context) => {
  const doses = await medicinesContext(context, "read");
  const { milestone } = context.req.valid("param");
  const { sentences } = context.req.valid("json");
  const language = chapterLanguage(context);
  const chapter = await writeChapter(
    rhythmContext(context, doses),
    milestone,
    language,
    async (facts) => {
      const fromPhone = sentences === null ? null : chapterSentences(facts, sentences);
      if (fromPhone !== null) return fromPhone;
      const written = await context.env.ai.model.generate(chapterWritingRequest(facts, language));
      const fitting = chapterSentences(facts, written.sentences);
      if (fitting === null) throw new AiError("ai_failed");
      return fitting;
    },
  );
  return context.json(chapter, 200);
});
