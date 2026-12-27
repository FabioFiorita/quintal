import { useState } from "react";
import type { Subscription } from "../contracts/schemas.ts";

export interface SubscriptionCheck {
  mutateAsync: (variables: undefined) => Promise<Subscription>;
  isPending: boolean;
  isError: boolean;
  error: unknown;
  data?: Subscription;
}

type PurchaseProblem = "purchaseFailed" | "restoreFailed" | "notYet";

export function useSubscriptionCheck(check: SubscriptionCheck, onSubscribed?: () => void) {
  const [problem, setProblem] = useState<PurchaseProblem>();

  async function ask(onAnswer?: (active: boolean) => void) {
    setProblem(undefined);
    const subscription = await check.mutateAsync(undefined).catch(() => undefined);
    if (!subscription) return false;
    onAnswer?.(subscription.active);
    if (subscription.active) onSubscribed?.();
    return subscription.active;
  }

  return {
    ask,
    checking: check.isPending,
    problem: problem ?? (check.data?.active === false ? ("notYet" as const) : undefined),
    error: check.error,
    say: setProblem,
    clear: () => setProblem(undefined),
  };
}
