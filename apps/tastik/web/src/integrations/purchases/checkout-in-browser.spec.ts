import { expect, test } from "vitest";
import { checkoutInBrowser } from "./checkout-in-browser.ts";
import { createLocalPurchases } from "./local.ts";
import { accountOne, testPurchases } from "./testing.ts";

const checkout = "https://dev.tastik.fabiofiorita.com/app/subscribe";

testPurchases(() =>
  checkoutInBrowser(createLocalPurchases({ locale: "en" }).purchases, {
    checkout,
    open: () => {},
  }),
);

test("buying opens the web checkout in the browser and buys nothing here", async () => {
  const local = createLocalPurchases({ locale: "en" });
  const opened: string[] = [];
  const purchases = checkoutInBrowser(local.purchases, {
    checkout,
    open: (url) => opened.push(url),
  });
  const [yearly] = await purchases.plans(accountOne);
  expect(await purchases.buy(accountOne, yearly?.id ?? "")).toBe("continuesInBrowser");
  expect(opened).toEqual([checkout]);
  expect(local.read()).toEqual([]);
});
