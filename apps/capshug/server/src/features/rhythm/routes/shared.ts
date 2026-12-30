import { chapterSentences, chapterWritingRequest, type ChapterFact } from "@capshug/contracts";
import { AiError } from "@quintal/ai/server";
import { localeFrom, type Locale } from "@quintal/i18n/locales";
import type { Context } from "hono";
import { medicineLimitFor } from "../../../http/plans.pure.ts";
import { planContext, type CapshugEnv } from "../../../http/routes.ts";

export function chapterLanguage(context: Context<CapshugEnv>) {
  return localeFrom(context.req.header("accept-language"));
}

export function sentencesWriter(accountId: string, context: Context<CapshugEnv>, language: Locale) {
  return async (facts: ChapterFact[]) => {
    await medicineLimitFor(planContext(context.env, accountId), "generate");
    const written = await context.env.ai.model.generate(chapterWritingRequest(facts, language));
    const fitting = chapterSentences(facts, written.sentences);
    if (fitting === null) throw new AiError("ai_failed");
    return fitting;
  };
}
