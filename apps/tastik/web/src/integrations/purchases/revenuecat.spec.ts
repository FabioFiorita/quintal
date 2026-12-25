import { describe, expect, onTestFinished, test, vi } from "vitest";
import { commands } from "vitest/browser";
import { createRevenueCatPurchases } from "./revenuecat.ts";
import { accountOne, accountTwo, presentIn, testPurchases } from "./testing.ts";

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

  test("after signing in to another account, the store asks about that account", async () => {
    const asked = vi.spyOn(globalThis, "fetch");
    onTestFinished(() => asked.mockRestore());
    const purchases = await testStore();
    const first = presentIn(purchases, accountOne, "Groceries");
    await expect.poll(() => first.target.textContent).toContain("Groceries");
    asked.mockClear();
    presentIn(purchases, accountTwo, "Packing");
    await expect
      .poll(() =>
        asked.mock.calls
          .map(([request]) => (request instanceof Request ? request.url : request.toString()))
          .join(),
      )
      .toContain(accountTwo);
  });

  test("speaks the app's language", async () => {
    const { target } = presentIn(await testStore({ locale: "pt-BR" }), accountOne, "Mercado");
    await expect.poll(() => target.textContent).toContain("O paywall atual");
    expect(target.textContent).toContain("Mercado");
  });
});
