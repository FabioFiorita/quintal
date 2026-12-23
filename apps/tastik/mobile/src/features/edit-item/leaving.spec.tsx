import {
  forgetRouterNavigations,
  routerNavigations,
  systemBack,
} from "@quintal/mobile-testing/expo-router";
import type { ListReply } from "@tastik/contracts";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { EditItemScreen } from "./screen.tsx";
import { EditListScreen } from "../edit-list/screen.tsx";
import { NewListScreen } from "../new-list/screen.tsx";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";

const party: ListReply = {
  list: {
    name: "Party",
    kind: "simple",
    icon: "list",
    items: [{ name: "Cake", kind: null, count: null, amount: null, stage: null }],
  },
  reply: "Here is a start.",
  suggestions: [],
};

describe("leaving a phone screen with changes in it", () => {
  const { show } = useTestScreen();
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const field = (name: string) => page.getByRole("textbox", { name });
  const question = () => page.getByRole("alertdialog", { name: "Discard changes?" });

  beforeEach(() => forgetRouterNavigations());

  async function editItem() {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      lists: [{ name: "Groceries", kind: "simple", items: [{ name: "Eggs" }] }],
      before: async (local) => {
        ids.list = (await local.listLists())[0]!.id;
        ids.item = (await local.getList(ids.list)).items[0]!.id;
      },
    });
    await expect.element(field("Item name")).toHaveValue("Eggs");
    return client;
  }

  async function editList(kind: "simple" | "calculator" = "simple", showTotal?: boolean) {
    const screen = (listId: string): ReactNode => <EditListScreen listId={listId} />;
    await show(<FirstList screen={screen} />, {
      lists: [{ name: "Trip", kind }],
      before: async (local) => {
        const [list] = await local.listLists();
        if (showTotal !== undefined) await local.updateList(list!.id, { showTotal });
      },
    });
    await expect.element(field("List name")).toHaveValue("Trip");
  }

  async function keepThenDiscard(typed: () => Promise<void>) {
    systemBack();
    await question().getByRole("button", { name: "Keep editing" }).click();
    expect(routerNavigations()).toEqual([]);
    await typed();
    systemBack();
    await question().getByRole("button", { name: "Discard" }).click();
    expect(routerNavigations()).toEqual(["back"]);
  }

  test("an item asks, keeps the note, and goes back on Discard", async () => {
    await editItem();
    await field("Notes").fill("Free range");
    await keepThenDiscard(() => expect.element(field("Notes")).toHaveValue("Free range"));
  });

  test("an item with nothing changed, or changed back, closes at once", async () => {
    await editItem();
    await field("Notes").fill("Free range");
    await field("Notes").fill("");
    systemBack();
    expect(question().query()).toBeNull();
    expect(routerNavigations()).toEqual(["back"]);
  });

  test("saving a changed item doesn't ask", async () => {
    await editItem();
    await field("Notes").fill("Free range");
    await button("Save").click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(question().query()).toBeNull();
  });

  test("deleting a changed item asks only about deleting", async () => {
    const client = await editItem();
    await field("Notes").fill("Free range");
    await button("Item options").click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page
      .getByRole("alertdialog", { name: "Delete Eggs?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(question().query()).toBeNull();
    const [list] = await client.listLists();
    await expect.poll(async () => (await client.getList(list!.id)).items).toEqual([]);
  });

  test("a list asks when changed", async () => {
    await editList();
    await field("List name").fill("Journey");
    await keepThenDiscard(() => expect.element(field("List name")).toHaveValue("Journey"));
  });

  test("a list nobody touched closes at once, even with a total kept from another kind", async () => {
    await editList("simple", true);
    systemBack();
    expect(question().query()).toBeNull();
    expect(routerNavigations()).toEqual(["back"]);
  });

  test("a changed list is saved without asking", async () => {
    await editList();
    await field("List name").fill("Journey");
    await button("Save").click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(question().query()).toBeNull();
  });

  test("a new list asks once it has a name, and not after it's created", async () => {
    const { client } = await show(<NewListScreen />);
    await button("Name a list").click();
    await field("List name").fill("Trip");
    systemBack();
    await question().getByRole("button", { name: "Keep editing" }).click();
    await button("Create").click();
    await expect.poll(routerNavigations).toHaveLength(1);
    expect(routerNavigations()).toEqual([`/lists/${(await client.listLists())[0]?.id}`]);
    expect(question().query()).toBeNull();
  });

  test("the chat asks with a conversation in it, and not after the list is created", async () => {
    await show(<NewListScreen />, { before: async (local) => local.ai.answer(party) });
    await field("Message").fill("A party");
    await button("Send message").click();
    await expect.element(page.getByText("Here is a start.")).toBeVisible();
    systemBack();
    await question().getByRole("button", { name: "Keep editing" }).click();
    await button("Create list").click();
    await expect.poll(routerNavigations).toHaveLength(1);
    expect(question().query()).toBeNull();
  });

  test("switching between describing and naming keeps both, and either one asks", async () => {
    await show(<NewListScreen />);
    await field("Message").fill("A party");
    await button("Name a list").click();
    systemBack();
    await question().getByRole("button", { name: "Keep editing" }).click();
    await field("List name").fill("Party");
    await button("Describe a list").click();
    await expect.element(field("Message")).toHaveValue("A party");
    await field("Message").fill("");
    systemBack();
    await expect.element(question()).toBeVisible();
  });

  test("an untouched chat closes at once", async () => {
    await show(<NewListScreen />);
    await expect.element(field("Message")).toBeVisible();
    systemBack();
    expect(question().query()).toBeNull();
    expect(routerNavigations()).toEqual(["back"]);
  });

  test("asks in Portuguese", async () => {
    await show(<NewListScreen />, { locale: "pt-BR" });
    await field("Mensagem").fill("Uma festa");
    systemBack();
    const asking = page.getByRole("alertdialog", { name: "Descartar alterações?" });
    await expect.element(asking.getByRole("button", { name: "Continuar editando" })).toBeVisible();
    await asking.getByRole("button", { name: "Descartar" }).click();
    expect(routerNavigations()).toEqual(["back"]);
  });
});
