import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { CreateStarterList } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "../list/screen.tsx";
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

const severalAtOnce = {
  en: "Write a few items at once, like “milk, 6 eggs”, and each one becomes its own item.",
  "pt-BR": "Escreva vários itens de uma vez, como “leite, 6 ovos”, e cada um vira um item.",
} as const;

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

  test.each([
    [
      "en",
      true,
      "Your free week has started. We'll email you on day 5, before anything is charged.",
    ],
    ["en", false, "You're subscribed. Your list is ready."],
    [
      "pt-BR",
      true,
      "Sua semana grátis começou. Vamos te mandar um e-mail no 5º dia, antes de qualquer cobrança.",
    ],
    ["pt-BR", false, "Assinatura feita. Sua lista está pronta."],
  ] as const)(
    "in %s, free week %s: the list opened after the purchase says what comes next",
    async (locale, inFreeTrial, note) => {
      const list = edited();
      await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} started />} />, {
        locale,
        lists: [],
        subscribed: true,
        inFreeTrial,
        before: async (client) => {
          await client.createStarterList(list);
        },
      });
      await expect.element(page.getByText(note)).toBeVisible();
      await expect.element(page.getByText(severalAtOnce[locale])).toBeVisible();
    },
  );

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

  test("an account without a subscription keeps the list on the device and sees no note", async () => {
    const list = edited();
    const { client, starterList } = await show(<ListsScreen />, {
      lists: [{ name: "Lisbon trip", kind: "simple" }],
      subscribed: false,
      starterListLeft: list,
    });
    await expect.element(page.getByText("Lisbon trip")).toBeVisible();
    await expect.element(page.getByText("Simple", { exact: true })).toBeVisible();
    expect(page.getByText("Your first list didn't reach your account.").query()).toBeNull();
    expect((await client.listLists()).map((each) => each.name)).toEqual(["Lisbon trip"]);
    expect(await starterList.saved()).toEqual(list);
    expect(routerNavigations()).not.toContain(`/lists/${list.id}?started=1`);
  });
});
