import type { PurchasesUserId } from "@tastik/client";
import { pricing, translator, type Locale } from "@tastik/i18n";
import type { PaywallInPage, PlanChoice } from "./paywall.ts";

export function createLocalPurchases({
  locale,
  onBought,
}: {
  locale: Locale;
  onBought?: () => void;
}) {
  const t = translator(locale);
  const { yearly, monthly } = pricing(locale);
  const plans = [
    {
      id: "$rc_annual",
      period: "yearly",
      freeTrial: true,
      line: t("paywall.yearlyTrial", { price: yearly }),
    },
    {
      id: "$rc_monthly",
      period: "monthly",
      freeTrial: false,
      line: t("paywall.monthly", { price: monthly }),
    },
  ] as const;
  const bought: { user: PurchasesUserId; planId: string }[] = [];
  let failNext = false;
  let failNextPurchase = false;
  let held: Promise<void> | undefined;

  function planItem(
    { id, line, ...plan }: (typeof plans)[number],
    buy: (planId: string, plan: PlanChoice) => void,
  ) {
    const item = document.createElement("li");
    item.className = "flex items-center justify-between gap-4 rounded-xl border p-4";
    const text = document.createElement("span");
    text.textContent = line;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rounded-lg border px-4 py-2";
    button.textContent = t("paywall.subscribe");
    button.addEventListener("click", () => buy(id, plan));
    item.append(text, button);
    return item;
  }

  const purchases: PaywallInPage = {
    checkout: "inPage",
    async presentPaywall({ user, target, list, onPurchaseStarted, onPurchaseFailed }) {
      if (failNext) {
        failNext = false;
        throw new Error("The local paywall was set to fail.");
      }
      const wait = held;
      held = undefined;
      await wait;
      return new Promise((resolve) => {
        const name = document.createElement("p");
        name.className = "text-lg font-semibold";
        name.textContent = list;
        const items = document.createElement("ul");
        items.className = "grid gap-3";
        items.append(
          ...plans.map((plan) =>
            planItem(plan, (planId, choice) => {
              onPurchaseStarted(choice);
              if (failNextPurchase) {
                failNextPurchase = false;
                onPurchaseFailed();
                return;
              }
              bought.push({ user, planId });
              onBought?.();
              resolve(choice);
            }),
          ),
        );
        target.className = "grid gap-4";
        target.replaceChildren(name, items);
      });
    },
  };

  return {
    purchases,
    read: () => bought.map((purchase) => ({ ...purchase })),
    failNextPaywall: () => {
      failNext = true;
    },
    failNextPurchase: () => {
      failNextPurchase = true;
    },
    holdNextPaywall: () => {
      let draw = () => {};
      held = new Promise<void>((resolve) => {
        draw = resolve;
      });
      return draw;
    },
  };
}
