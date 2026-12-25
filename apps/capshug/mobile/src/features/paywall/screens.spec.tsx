import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import SubscribeRoute from "../../app/subscribe.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

describe("Capshug's paywall on the phone", () => {
  const { show } = useTestScreen();

  test("SUB-1, SUB-2 and SUB-11: the yearly plan starts with a free week, and buying it subscribes this account", async () => {
    const { client, analytics, purchases } = await show(<SubscribeRoute />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "$3.99 a month" })).toBeVisible();
    await page.getByRole("button", { name: "$19.99 a year, first week free" }).click();
    await expect.poll(async () => (await client.subscription()).active).toBe(true);
    const account = (await client.session())?.account.id;
    expect(purchases.read()).toEqual([{ user: account, period: "yearly" }]);
    await expect
      .poll(() => analytics.read().filter(({ event }) => event !== "screen_viewed"))
      .toEqual([
        { event: "purchase_started", properties: { period: "yearly" } },
        { event: "purchase_completed", properties: { period: "yearly", free_trial: true } },
      ]);
  });
});
