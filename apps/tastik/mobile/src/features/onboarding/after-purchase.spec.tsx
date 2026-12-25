import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { CreateStarterList } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { ListsScreen } from "../lists/screen.tsx";

let made = 0;

function edited(): CreateStarterList {
  made += 1;
  return {
    id: `00000000-0000-4000-8000-${String(made).padStart(12, "0")}`,
    name: "Weekly shop",
    kind: "stepper",
    icon: "cart",
    color: "green",
    items: [{ name: "Oat milk", count: 2 }, { name: "Eggs" }],
  };
}

describe("the first list, after the purchase, on the phone", () => {
  const { show } = useTestScreen();

  beforeEach(() => forgetRouterNavigations());

  test("Lists waits while the edited list is made, then opens it once", async () => {
    const list = edited();
    const { client, starterList } = await show(<ListsScreen />, {
      lists: [],
      subscribed: true,
      starterListLeft: list,
    });
    await expect.poll(() => routerNavigations()).toEqual([`/lists/${list.id}?started=1`]);
    expect((await client.listLists()).map((each) => each.name)).toEqual(["Weekly shop"]);
    expect(await starterList.saved()).toBeNull();
    await expect.element(page.getByText("Weekly shop")).toBeVisible();
    expect(routerNavigations()).toEqual([`/lists/${list.id}?started=1`]);
  });

  test("when the list doesn't reach the account, Lists says so and Try again makes it", async () => {
    const list = edited();
    const { starterList } = await show(<ListsScreen />, {
      lists: [],
      subscribed: true,
      starterListLeft: list,
      before: async (client) =>
        client.failNext("createStarterList", new TypeError("Network request failed")),
    });
    await expect
      .element(page.getByText("Your first list didn't reach your account."))
      .toBeVisible();
    expect(await starterList.saved()).toEqual(list);
    expect(routerNavigations()).toEqual([]);
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await expect.element(page.getByText("Weekly shop")).toBeVisible();
    await expect
      .element(page.getByText("Your first list didn't reach your account."))
      .not.toBeInTheDocument();
    expect(await starterList.saved()).toBeNull();
  });
});
