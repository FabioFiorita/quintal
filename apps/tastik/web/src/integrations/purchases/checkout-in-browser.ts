import type { CheckoutInBrowser } from "./paywall.ts";

export function checkoutInBrowser({
  checkout,
  open,
}: {
  checkout: string;
  open: (url: string) => void;
}): CheckoutInBrowser {
  return { checkout: "inBrowser", openCheckout: () => open(checkout) };
}
