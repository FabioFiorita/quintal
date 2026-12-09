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

  test("shows the offering a development build names instead", async () => {
    const purchases = await testStore({ previewOffering: "paywall_a_preview" });
    const { target } = presentIn(purchases, accountOne, "Weekly shop");
    await expect.poll(() => target.textContent).toContain("The preview paywall");
    expect(target.textContent).not.toContain("The current paywall");
  });

  test("speaks the app's language", async () => {
    const { target } = presentIn(await testStore({ locale: "pt-BR" }), accountOne, "Mercado");
    await expect.poll(() => target.textContent).toContain("O paywall atual");
    expect(target.textContent).toContain("Mercado");
  });

  test("fails when the offering it names doesn't exist", async () => {
    const { outcome } = presentIn(
      await testStore({ previewOffering: "no_such_offering" }),
      accountOne,
      "Weekly shop",
    );
    await expect(outcome).rejects.toThrow("RevenueCat has no offering no_such_offering.");
  });
});
