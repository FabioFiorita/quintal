import { AiError } from "../models/error.pure.ts";
import { aiFailedCode, aiLimitReachedCode, type AiErrorCode } from "../contracts/codes.pure.ts";
import { monthlyResetAt, usageMonth } from "../contracts/month.pure.ts";

class AiLimitReached extends AiError {
  readonly resetsAt: string;

  constructor(resetsAt: string) {
    super(aiLimitReachedCode);
    this.name = "AiLimitReached";
    this.resetsAt = resetsAt;
  }
}

export const aiErrorStatus: Record<AiErrorCode, 429 | 503> = {
  ai_limit_reached: 429,
  ai_failed: 503,
};

export function aiErrorBody(error: AiError) {
  return error instanceof AiLimitReached
    ? { error: aiLimitReachedCode, resetsAt: error.resetsAt }
    : { error: aiFailedCode };
}

export interface AiUsageStore {
  claim(accountId: string, month: string, limit: number, requests?: number): Promise<boolean>;
  release(accountId: string, month: string): Promise<void>;
  used(accountId: string, month: string): Promise<number>;
}

export interface AiAllowance {
  usage: AiUsageStore;
  monthlyLimit: number;
  now: () => string;
}

export async function aiUsageThisMonth(allowance: AiAllowance, accountId: string) {
  const now = allowance.now();
  return {
    used: await allowance.usage.used(accountId, usageMonth(now)),
    limit: allowance.monthlyLimit,
    resetsAt: monthlyResetAt(now),
  };
}

export async function allWithinMonthlyLimit<Result>(
  allowance: AiAllowance,
  accountId: string,
  runs: readonly (() => Promise<Result>)[],
): Promise<PromiseSettledResult<Result>[]> {
  const now = allowance.now();
  const month = usageMonth(now);
  const claimed =
    runs.length <= allowance.monthlyLimit &&
    (await allowance.usage.claim(accountId, month, allowance.monthlyLimit, runs.length));
  if (!claimed) throw new AiLimitReached(monthlyResetAt(now));
  return Promise.allSettled(
    runs.map(async (run) => {
      try {
        return await run();
      } catch (error) {
        await allowance.usage.release(accountId, month);
        throw error;
      }
    }),
  );
}

export async function withinMonthlyLimit<Result>(
  allowance: AiAllowance,
  accountId: string,
  run: () => Promise<Result>,
) {
  const [result] = await allWithinMonthlyLimit(allowance, accountId, [run]);
  if (result?.status !== "fulfilled") throw result?.reason;
  return result.value;
}
