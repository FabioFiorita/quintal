import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { PaywallScreen } from "./screens.ts";

describe("the paywall on the phone", () => {
  const { show } = useTestScreen();

  test("buying the yearly plan subscribes the account and records the funnel", async () => {
    const { client, analytics, purchases } = await show(<PaywallScreen />, { subscribed: false });
    await page.getByRole("button", { name: "$14.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    const user = (await client.session())?.account.id;
    expect(purchases.read()).toEqual([{ user, period: "yearly" }]);
    await expect
      .poll(() => analytics.read().filter(({ event }) => event !== "screen_viewed"))
      .toEqual([
        { event: "purchase_started", properties: { period: "yearly" } },
        { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
      ]);
  });
});

describe("the list Tastik's paywall names", () => {
  const { show } = useTestScreen();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("when the lists didn't load and the retry is slow, still shows the plans and says your lists", async () => {
    await show(<PaywallScreen />, {
      subscribed: false,
      lists: [],
      before: async (client) => {
        vi.spyOn(client, "listLists")
          .mockRejectedValueOnce(new Error("Network request failed"))
          .mockReturnValue(new Promise(() => {}));
      },
    });
    await expect.element(page.getByText("Your lists", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "$2.99 a month" })).toBeVisible();
  });
});
