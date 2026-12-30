import type { CreateStarterList } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const edited: CreateStarterList = {
  id: "00000000-0000-4000-8000-0000000000c1",
  name: "Weekly shop",
  kind: "stepper",
  icon: "cart",
  color: "green",
  items: [{ name: "Oat milk", count: 2 }, { name: "Eggs" }],
};

describe("the first list, after the purchase, on the web", () => {
  const { state, open } = useTestApp(390);
  const heading = () => page.getByRole("heading").first();

  test.each([
    [true, "Your free week has started. We'll email you on day 5, before anything is charged."],
    [false, "You're subscribed. Your list is ready."],
  ] as const)(
    "free week %s: the edited list is made once and opens with what comes next",
    async (inFreeTrial, note) => {
      const client = await open("/", {
        lists: [],
        subscribed: true,
        inFreeTrial,
        starterListLeft: edited,
      });
      await expect.element(heading()).toHaveTextContent("Weekly shop");
      await expect.element(page.getByText(note)).toBeVisible();
      await expect
        .element(
          page.getByText("Add anything. Type a few things at once and Smart Add splits them."),
        )
        .toBeVisible();
      const lists = await client.listLists();
      expect(lists.map((list) => list.name)).toEqual(["Weekly shop"]);
      expect((await client.getList(lists[0]!.id)).items.map((item) => item.name)).toEqual([
        "Oat milk",
        "Eggs",
      ]);
      expect(await state.firstRun.starterList.saved()).toBeNull();
    },
  );

  test("leaving at the starter list and coming back keeps the edits", async () => {
    await open("/", {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: {
        step: "starter_list",
        answers: {
          lists_most: ["groceries"],
          shares_with: ["household"],
          gets_in_way: [],
          found_us: ["instagram"],
        },
      },
      starterListLeft: edited,
    });
    await expect.element(heading()).toHaveTextContent("Your Groceries list");
    await expect
      .element(page.getByRole("textbox", { name: "List name" }))
      .toHaveValue("Weekly shop");
    await expect.element(page.getByRole("textbox", { name: "Item 2" })).toHaveValue("Eggs");
  });

  test("when the list doesn't reach the account, Lists says so and Try again makes it", async () => {
    await open("/", {
      lists: [],
      subscribed: true,
      starterListLeft: edited,
      before: (client) => client.failNext("createStarterList", new TypeError("Failed to fetch")),
    });
    await expect
      .element(page.getByText("Your first list didn't reach your account."))
      .toBeVisible();
    expect(await state.firstRun.starterList.saved()).toEqual(edited);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("Weekly shop")).toBeVisible();
    await expect
      .element(page.getByText("Your first list didn't reach your account."))
      .not.toBeInTheDocument();
    expect(await state.firstRun.starterList.saved()).toBeNull();
  });
});
