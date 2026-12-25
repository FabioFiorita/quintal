import { monthlyResetAt, usageMonth } from "@quintal/ai/contracts";
import type { z } from "zod";
import { TastikApiError } from "../../../product.ts";
import type { LocalTastikAi } from "./local-world.ts";

export function generateAll<Output>(
  ai: LocalTastikAi,
  { accountId, today, monthlyLimit }: { accountId: string; today: string; monthlyLimit: number },
  schema: z.ZodType<Output>,
  requests: number,
): (Output | undefined)[] {
  const usage = `${accountId} ${usageMonth(today)}`;
  const used = ai.used.get(usage) ?? 0;
  if (used + requests > monthlyLimit) {
    throw new TastikApiError(429, { error: "ai_limit_reached", resetsAt: monthlyResetAt(today) });
  }
  const answers = Array.from({ length: requests }, () => {
    if (ai.unreachable || ai.answers.length === 0) return undefined;
    return schema.safeParse(ai.answers.shift()).data;
  });
  ai.used.set(usage, used + answers.filter((answer) => answer !== undefined).length);
  return answers;
}
