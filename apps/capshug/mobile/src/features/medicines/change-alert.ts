import type { Translate } from "@capshug/i18n";
import { requiresSubscription } from "@quintal/subscriptions/client";
import { tellProblem } from "../../ui/index.ts";

export function changeAlert(t: Translate, message: (t: Translate, error: unknown) => string) {
  return (error: unknown) => {
    if (!requiresSubscription(error)) tellProblem(t, message(t, error));
  };
}
