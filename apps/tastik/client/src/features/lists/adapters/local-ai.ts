import { monthlyResetAt, usageMonth } from "@quintal/ai/contracts";
import type { z } from "zod";
import { TastikApiError } from "../../../errors.ts";
import type { LocalTastikAi } from "./local-world.ts";

export function generate<Output>(
  ai: LocalTastikAi,
  { accountId, today, monthlyLimit }: { accountId: string; today: string; monthlyLimit: number },
  schema: z.ZodType<Output>,
): Output | undefined {
  const usage = `${accountId} ${usageMonth(today)}`;
  const used = ai.used.get(usage) ?? 0;
  if (used >= monthlyLimit) {
    throw new TastikApiError(429, { error: "ai_limit_reached", resetsAt: monthlyResetAt(today) });
  }
  if (ai.unreachable || ai.answers.length === 0) return undefined;
  const answer = schema.safeParse(ai.answers.shift());
  if (!answer.success) return undefined;
  ai.used.set(usage, used + 1);
  return answer.data;
}
