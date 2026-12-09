import { expect, test } from "vitest";
import { checkoutInBrowser } from "./checkout-in-browser.ts";

test("subscribing opens the web checkout in the browser", () => {
  const opened: string[] = [];
  const purchases = checkoutInBrowser({
    checkout: "https://dev.tastik.fabiofiorita.com/app/subscribe",
    open: (url) => opened.push(url),
  });
  purchases.openCheckout();
  expect(opened).toEqual(["https://dev.tastik.fabiofiorita.com/app/subscribe"]);
});
