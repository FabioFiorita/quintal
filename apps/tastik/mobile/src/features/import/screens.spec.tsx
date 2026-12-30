import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import ImportRoute from "../../app/import.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { oldTastikPhones } from "./fixtures.ts";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const imports = (entries: readonly { event: string }[]) =>
  entries.filter(({ event }) => event.startsWith("import_")).map(({ event }) => event);

afterEach(() => {
  forgetRouterNavigations();
});

describe("bringing Tastik 4's lists into the account", () => {
  const { show } = useTestScreen();

  test("IMP-1, IMP-2: the offer says what this phone holds, and the same lists arrive in the account", async () => {
    const { client, analytics } = await show(<ImportRoute />, { oldApp: oldTastikPhones.everyday });
    await expect.element(page.getByText("Lists on this device")).toBeVisible();
    await expect.element(page.getByText("6", { exact: true })).toBeVisible();
    await expect.element(page.getByText("12", { exact: true })).toBeVisible();
    await expect.element(page.getByText("3", { exact: true })).toBeVisible();
    await expect
      .element(
        page.getByText(
          "Lists shared with you aren't included. Ask the owners for new invitations.",
        ),
      )
      .toBeVisible();

    await button("Bring them in").click();
    await expect.element(page.getByText("Import complete")).toBeVisible();
    const lists = await client.listLists();
    expect(lists.map((list) => list.name).sort()).toEqual([
      "Groceries",
      "Kitchen redo",
      "Lisbon trip costs",
      "Old ideas",
      "Weekend",
      "Welcome to Tastik",
    ]);
    expect(await client.v4ImportReceipt()).toMatchObject({
      listsCount: 6,
      itemsCount: 12,
      tagsCount: 3,
    });

    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect(imports(analytics.read())).toEqual([
      "import_offered",
      "import_started",
      "import_completed",
    ]);
  });

  test("PAY-6: someone without a plan is asked about their old Pro after the import, and restores it there", async () => {
    const { client, analytics, purchases } = await show(<ImportRoute />, {
      oldApp: oldTastikPhones.everyday,
      subscribed: false,
    });
    await button("Bring them in").click();
    await button("Continue").click();
    await expect.element(page.getByText("Did you already have Pro?")).toBeVisible();

    purchases.nextRestore("failed");
    await button("Restore purchases").click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Tastik couldn't restore your purchases. Try again.");
    await button("Restore purchases").click();
    await expect.element(page.getByText("No Pro on this Apple Account")).toBeVisible();
    expect(analytics.read()).not.toContainEqual({ event: "purchases_restored", properties: {} });

    purchases.storeHoldsPurchase();
    await button("Try again").click();
    await expect.element(page.getByText("Your Pro is back")).toBeVisible();
    expect((await client.subscription()).active).toBe(true);
    expect(analytics.read()).toContainEqual({ event: "purchases_restored", properties: {} });
    expect(routerNavigations()).toEqual([]);
    await button("Continue").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
  });

  test("PAY-6: Not now asks about the old Pro too, and leaving never touches the store's purchases", async () => {
    const { client, purchases } = await show(<ImportRoute />, {
      oldApp: oldTastikPhones.everyday,
      subscribed: false,
    });
    purchases.storeHoldsPurchase();
    await button("Not now").click();
    await button("I didn't have Pro").click();
    await expect.poll(routerNavigations).toEqual(["/"]);
    expect((await client.subscription()).active).toBe(false);
  });
});
