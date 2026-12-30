import {
  apiErrorWithAiSchema,
  chapterMilestoneSchema,
  rhythmChapterSchema,
} from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { describeErrors } from "@quintal/api/server";
import { capshugRoutes } from "../../../http/routes.ts";
import { writeChapter } from "../domain.ts";
import { chapterLanguage, sentencesWriter } from "./shared.ts";
import { rhythmContext } from "../../../http/contexts.ts";

const route = createRoute({
  method: "post",
  path: "/rhythm/chapters/{milestone}/sentences",
  description:
    "Writes a chapter's sentences once in the language of Accept-Language and keeps them. A sentence that uses a number not in its fact is refused. A chapter already written answers its kept sentences without writing again. Doesn't count against the monthly AI requests. Generating new text for an account with imported medicines requires a subscription.",
  request: {
    params: z.object({ milestone: z.coerce.number().pipe(chapterMilestoneSchema) }),
  },
  responses: {
    200: {
      description: "The chapter with its sentences",
      content: { "application/json": { schema: rhythmChapterSchema } },
    },
    ...describeErrors(apiErrorWithAiSchema, {
      400: "The input is invalid",
      401: "Not signed in",
      402: "Generating new text requires a subscription for this account",
      404: "The account hasn't opened this chapter (chapter_not_found)",
      503: "The AI failed or wrote sentences that don't fit the facts (ai_failed); the phone shows the facts as plain lines and tries again later",
    }),
  },
});

export const writeChapterRoute = capshugRoutes("read").openapi(route, async (context) => {
  const doses = context.var.medicines;
  const { milestone } = context.req.valid("param");
  const language = chapterLanguage(context);
  const chapter = await writeChapter(
    rhythmContext(context, doses),
    milestone,
    language,
    sentencesWriter(doses.accountId, context, language),
  );
  return context.json(chapter, 200);
});
