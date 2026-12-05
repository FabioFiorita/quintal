import { aiFailedCode, aiLimitReachedCode, type AiErrorCode } from "../contracts/codes.pure.ts";

export class AiError extends Error {
  readonly code: AiErrorCode;

  constructor(code: AiErrorCode, options?: ErrorOptions) {
    super(code, options);
    this.name = "AiError";
    this.code = code;
  }
}

export class AiLimitReached extends AiError {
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
  claim(accountId: string, month: string, limit: number): Promise<boolean>;
  release(accountId: string, month: string): Promise<void>;
  used(accountId: string, month: string): Promise<number>;
}

export interface AiAllowance {
  usage: AiUsageStore;
  monthlyLimit: number;
  now: () => string;
}

export function usageMonth(now: string) {
  return new Date(now).toISOString().slice(0, 7);
}

export function monthlyResetAt(now: string) {
  const today = new Date(now);
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1)).toISOString();
}

export async function aiUsageThisMonth(allowance: AiAllowance, accountId: string) {
  const now = allowance.now();
  return {
    used: await allowance.usage.used(accountId, usageMonth(now)),
    limit: allowance.monthlyLimit,
    resetsAt: monthlyResetAt(now),
  };
}

export async function withinMonthlyLimit<Result>(
  allowance: AiAllowance,
  accountId: string,
  run: () => Promise<Result>,
) {
  const now = allowance.now();
  const month = usageMonth(now);
  const claimed =
    allowance.monthlyLimit > 0 &&
    (await allowance.usage.claim(accountId, month, allowance.monthlyLimit));
  if (!claimed) throw new AiLimitReached(monthlyResetAt(now));
  try {
    return await run();
  } catch (error) {
    await allowance.usage.release(accountId, month);
    throw error;
  }
}
