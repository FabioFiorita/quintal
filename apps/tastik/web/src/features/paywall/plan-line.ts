import type { TranslationKey } from "@tastik/i18n";
import type { Plan } from "../../integrations/purchases/plans.ts";

const lines = {
  yearly: "paywall.yearly",
  monthly: "paywall.monthly",
  weekly: "paywall.weekly",
} as const satisfies Record<Plan["period"], TranslationKey>;

export function planLine(plan: Plan) {
  if (plan.period === "yearly" && plan.freeTrial) return "paywall.yearlyTrial" as const;
  return lines[plan.period];
}
