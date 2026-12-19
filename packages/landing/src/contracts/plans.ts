import type { PlansCopy } from "./copy.ts";

type PlanKey =
  | "price.title"
  | "price.yearlyPlan"
  | "price.freeWeek"
  | "price.monthlyPlan"
  | "price.noFreeWeek"
  | "price.includes"
  | "price.trial"
  | "price.today"
  | "price.today.what"
  | "price.day5"
  | "price.day5.what"
  | "price.day7"
  | "price.day7.what"
  | "price.cancel"
  | "price.where";

type PricedKey = "price.perYear" | "price.worksOut" | "price.perMonth";

export function yearlyPerMonth(locale: string, plan: { currency: string; yearly: number }) {
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: plan.currency });
  return money.format(Math.round((plan.yearly / 12) * 100) / 100);
}

export function plansCopy({
  translate,
  price,
  features,
}: {
  translate: (key: PlanKey | PricedKey, values: { price: string }) => string;
  price: { yearly: string; monthly: string; yearlyPerMonth: string };
  features: readonly string[];
}): PlansCopy {
  const t = (key: PlanKey) => translate(key, { price: "" });
  return {
    title: t("price.title"),
    yearly: {
      name: t("price.yearlyPlan"),
      price: translate("price.perYear", { price: price.yearly }),
      perMonth: translate("price.worksOut", { price: price.yearlyPerMonth }),
      badge: t("price.freeWeek"),
    },
    monthly: {
      name: t("price.monthlyPlan"),
      price: translate("price.perMonth", { price: price.monthly }),
      note: t("price.noFreeWeek"),
    },
    includes: { title: t("price.includes"), features },
    trial: {
      title: t("price.trial"),
      steps: [
        { when: t("price.today"), what: t("price.today.what") },
        { when: t("price.day5"), what: t("price.day5.what") },
        { when: t("price.day7"), what: t("price.day7.what") },
      ],
    },
    cancel: t("price.cancel"),
    where: t("price.where"),
  };
}
