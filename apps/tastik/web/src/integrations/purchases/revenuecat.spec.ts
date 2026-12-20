import { describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { createRevenueCatPurchases } from "./revenuecat.ts";
import { accountOne, presentIn, testPurchases } from "./testing.ts";

const testStoreKey = "test_XBakuIvlETSdgBuLJmKPMcWLUkQ";

async function testStore(options: Partial<Parameters<typeof createRevenueCatPurchases>[1]> = {}) {
  await commands.serveTestStore();
  return createRevenueCatPurchases(testStoreKey, {
    locale: "en",
    proxyURL: new URL("/__tastik_revenuecat", window.location.href).href,
    ...options,
  });
}

describe("RevenueCat's paywall, with answers shaped like the Test Store's", () => {
  testPurchases(() => testStore());

  test("shows the current offering's paywall, with the person's list", async () => {
    const { target } = presentIn(await testStore(), accountOne, "Weekly shop");
    await expect.poll(() => target.textContent).toContain("The current paywall");
    expect(target.textContent).toContain("Weekly shop");
  });

  test("speaks the app's language", async () => {
    const { target } = presentIn(await testStore({ locale: "pt-BR" }), accountOne, "Mercado");
    await expect.poll(() => target.textContent).toContain("O paywall atual");
    expect(target.textContent).toContain("Mercado");
  });
});
