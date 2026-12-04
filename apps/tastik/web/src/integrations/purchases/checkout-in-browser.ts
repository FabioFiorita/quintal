import type { Purchases } from "./plans.ts";

export function checkoutInBrowser(
  purchases: Purchases,
  { checkout, open }: { checkout: string; open: (url: string) => void },
): Purchases {
  return {
    plans: (user) => purchases.plans(user),
    async buy() {
      open(checkout);
      return "continuesInBrowser";
    },
  };
}
