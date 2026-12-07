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

const smartAdd = {
  en: "Add anything. Type a few things at once and Smart Add splits them.",
  "pt-BR": "Adicione qualquer coisa. Digite várias de uma vez e a adição inteligente separa.",
} as const;

describe("the first list, after the purchase, on the web", () => {
  const { state, open } = useTestApp(390);
  const heading = () => page.getByRole("heading").first();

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
    "in %s, free week %s: the edited list is made once and opens with what comes next",
    async (locale, inFreeTrial, note) => {
      const client = open("/", {
        locale,
        lists: [],
        subscribed: true,
        inFreeTrial,
        starterListLeft: edited,
      });
      await expect.element(heading()).toHaveTextContent("Weekly shop");
      await expect.element(page.getByText(note)).toBeVisible();
      await expect.element(page.getByText(smartAdd[locale])).toBeVisible();
      const lists = await client.listLists();
      expect(lists.map((list) => list.name)).toEqual(["Weekly shop"]);
      expect((await client.getList(lists[0]!.id)).items.map((item) => item.name)).toEqual([
        "Oat milk",
        "Eggs",
      ]);
      expect(await state.starterList.saved()).toBeNull();
    },
  );

  test("leaving at the starter list and coming back keeps the edits", async () => {
    open("/", {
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

  test("a different first list answer starts that list fresh", async () => {
    open("/", {
      signedOut: true,
      subscribed: false,
      onboardingLeftAt: {
        step: "starter_list",
        answers: {
          lists_most: ["packing"],
          shares_with: ["just_me"],
          gets_in_way: [],
          found_us: ["instagram"],
        },
      },
      starterListLeft: edited,
    });
    await expect.element(heading()).toHaveTextContent("Your Packing list");
    await expect.element(page.getByRole("textbox", { name: "Item 1" })).toHaveValue("Passport");
    expect(await state.starterList.saved()).toMatchObject({ name: "Packing", kind: "simple" });
  });

  test("when the list doesn't reach the account, Lists says so and Try again makes it", async () => {
    open("/", {
      lists: [],
      subscribed: true,
      starterListLeft: edited,
      before: (client) => client.failNext("createStarterList", new TypeError("Failed to fetch")),
    });
    await expect
      .element(page.getByText("Your first list isn't in your account yet."))
      .toBeVisible();
    expect(await state.starterList.saved()).toEqual(edited);
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("Weekly shop")).toBeVisible();
    await expect
      .element(page.getByText("Your first list isn't in your account yet."))
      .not.toBeInTheDocument();
    expect(await state.starterList.saved()).toBeNull();
  });

  test("an account that was already subscribed gets the list it just edited, beside its other lists", async () => {
    const client = open("/", {
      lists: [{ name: "Lisbon trip", kind: "simple" }],
      subscribed: true,
      starterListLeft: edited,
    });
    await expect.element(heading()).toHaveTextContent("Weekly shop");
    expect((await client.listLists()).map((list) => list.name).sort()).toEqual([
      "Lisbon trip",
      "Weekly shop",
    ]);
  });
});
