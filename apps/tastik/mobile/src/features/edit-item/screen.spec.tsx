import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { TastikContractError } from "@tastik/client";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { EditItemScreen } from "./screen.tsx";

afterEach(() => {
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
});

function returnToApp() {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
}

const nextPaint = () => new Promise(requestAnimationFrame);

describe("editing an item on the phone", () => {
  const { show } = useTestScreen();

  test("reopens a Brazilian amount with cents and keeps comma input editable", async () => {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      locale: "pt-BR",
      lists: [{ name: "Mercado", kind: "calculator", items: [{ name: "Café", amount: 24.9 }] }],
      before: async (local) => {
        ids.list = (await local.listLists())[0]!.id;
        ids.item = (await local.getList(ids.list)).items[0]!.id;
      },
    });
    const amount = page.getByRole("textbox", { name: "Valor" });
    await expect.element(amount).toHaveValue("24,90");
    await amount.fill("18,");
    await expect.element(amount).toHaveValue("18,");
    await amount.fill("18,50");
    await page.getByRole("textbox", { name: "Quantidade" }).fill("1,5");
    await page.getByRole("button", { name: "Salvar" }).click();
    await expect
      .poll(async () => (await client.getList(ids.list)).items[0])
      .toMatchObject({ count: 1.5, amount: 18.5 });
  });

  test("asks which number 1.500 is and saves the one the person picks", async () => {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      locale: "pt-BR",
      lists: [{ name: "Contas", kind: "calculator", items: [{ name: "Aluguel", amount: 900 }] }],
      before: async (local) => {
        ids.list = (await local.listLists())[0]!.id;
        ids.item = (await local.getList(ids.list)).items[0]!.id;
      },
    });
    const amount = page.getByRole("textbox", { name: "Valor" });
    const save = page.getByRole("button", { name: "Salvar" });
    const saved = async () => (await client.getList(ids.list)).items[0];
    await amount.fill("1.500");
    await save.click();
    await expect.element(page.getByText("Você quis dizer 1.500 ou 1,5?")).toBeVisible();
    expect(await saved()).toMatchObject({ amount: 900 });
    await page.getByRole("button", { name: "1.500" }).click();
    await expect.element(amount).toHaveValue("1500");
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await save.click();
    await expect.poll(saved).toMatchObject({ amount: 1500 });
  });

  test("a count changed without a connection closes the page and is saved later, over someone else's new name", async () => {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      lists: [{ name: "Groceries", kind: "stepper", items: [{ name: "Eggs" }] }],
      before: async (local) => {
        ids.list = (await local.listLists())[0]!.id;
        ids.item = (await local.getList(ids.list)).items[0]!.id;
      },
    });
    const saved = async () => (await client.getList(ids.list)).items[0];
    const count = page.getByRole("textbox", { name: "Count" });
    await count.fill("12");
    await client.updateItem(ids.list, ids.item, { name: "Brown eggs", version: 1 });
    onlineManager.setOnline(false);
    const before = routerNavigations().length;
    await page.getByRole("button", { name: "Save" }).click();
    await expect.poll(() => routerNavigations().slice(before)).toEqual(["back"]);
    onlineManager.setOnline(true);
    await expect.poll(saved).toMatchObject({ name: "Brown eggs", count: 12 });
  });

  for (const kind of ["stepper", "kanban"] as const)
    test("keeps newer progress when renaming a " + kind, async () => {
      const ids = { list: "", item: "" };
      function Screen() {
        return <EditItemScreen listId={ids.list} itemId={ids.item} />;
      }
      const { client } = await show(<Screen />, {
        lists: [{ name: "Groceries", kind, items: [{ name: "Rice" }] }],
        before: async (local) => {
          ids.list = (await local.listLists())[0]!.id;
          ids.item = (await local.getList(ids.list)).items[0]!.id;
        },
      });
      await page.getByRole("textbox", { name: "Item name" }).fill("Brown rice");
      await client.updateItem(
        ids.list,
        ids.item,
        kind === "stepper" ? { count: 6 } : { stage: "done" },
      );
      await page.getByRole("button", { name: "Save" }).click();
      const read = async () => (await client.getList(ids.list)).items[0]!;
      await expect.poll(async () => (await read()).name).toBe("Brown rice");
      expect(await read()).toMatchObject(kind === "stepper" ? { count: 6 } : { stage: "done" });
    });

  test("says a failed save right above Save, where people see it however long the form is", async () => {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      lists: [{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }] }],
      before: async (local) => {
        const [list] = await local.listLists();
        ids.list = list?.id ?? "";
        ids.item = (await local.getList(ids.list)).items[0]?.id ?? "";
      },
    });
    await page.getByRole("textbox", { name: "Item name" }).fill("Pans");
    client.failNext("updateItem", new TastikContractError(404, "Not found"));
    const pinned = page.getByTestId("keyboard-sticky");
    await pinned.getByRole("button", { name: "Save" }).click();
    await expect.element(pinned.getByText("That didn't save. Try again.")).toBeVisible();
  });

  test("reloads the other person's version with a note when the item changed elsewhere, then saves what it shows", async () => {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      lists: [{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }] }],
      before: async (local) => {
        const [list] = await local.listLists();
        ids.list = list?.id ?? "";
        ids.item = (await local.getList(ids.list)).items[0]?.id ?? "";
      },
    });
    const name = async () => (await client.getList(ids.list)).items[0]?.name;
    const field = page.getByRole("textbox", { name: "Item name" });
    await field.fill("Washing up");
    const [dishes] = (await client.getList(ids.list)).items;
    const refreshed = { done: false };
    const getList = client.getList.bind(client);
    Object.assign(client, {
      getList: async (listId: string) => {
        const list = await getList(listId);
        if (list.items[0]?.name === "Wash the dishes") refreshed.done = true;
        return list;
      },
    });
    await client.updateItem(ids.list, ids.item, {
      name: "Wash the dishes",
      version: dishes?.version,
    });
    window.dispatchEvent(new Event("visibilitychange"));
    await expect.poll(() => refreshed.done).toBe(true);
    await page.getByRole("button", { name: "Save" }).click();
    await expect
      .element(page.getByText("This item changed elsewhere. Review it and save again."))
      .toBeVisible();
    await expect.element(field).toHaveValue("Wash the dishes");
    expect(await name()).toBe("Wash the dishes");
    await field.fill("Wash the dishes tonight");
    const updateItem = client.updateItem.bind(client);
    Object.assign(client, {
      updateItem: async (...request: Parameters<typeof updateItem>) => {
        await nextPaint();
        await nextPaint();
        return updateItem(...request);
      },
    });
    const before = routerNavigations().length;
    await page.getByRole("button", { name: "Save" }).click();
    await expect.poll(name).toBe("Wash the dishes tonight");
    await expect.poll(() => routerNavigations().slice(before)).toEqual(["back"]);
  });

  async function showItem({ withFile }: { withFile: boolean }) {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      lists: [{ name: "Side project", kind: "simple", items: [{ name: "Landing page" }] }],
      before: async (local) => {
        const [list] = await local.listLists();
        ids.list = list?.id ?? "";
        ids.item = (await local.getList(ids.list)).items[0]?.id ?? "";
        if (!withFile) return;
        await local.addAttachment(ids.list, ids.item, {
          id: local.newId(),
          name: "brief.txt",
          file: new Blob(["Hero copy"], { type: "text/plain" }),
        });
      },
    });
    const items = async () => (await client.getList(ids.list)).items;
    const duplicate = async () => {
      await page.getByRole("button", { name: "Item options" }).click();
      await page.getByRole("button", { name: "Duplicate" }).click();
    };
    return { client, ids, items, duplicate };
  }

  test("moves a done kanban item back to To do through its stage", async () => {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      lists: [{ name: "Kitchen", kind: "kanban", items: [{ name: "Tiles", stage: "done" }] }],
      before: async (local) => {
        const [list] = await local.listLists();
        ids.list = list?.id ?? "";
        ids.item = (await local.getList(ids.list)).items[0]?.id ?? "";
      },
    });
    await page.getByLabelText("To do", { exact: true }).click();
    await page.getByRole("button", { name: "Save" }).click();
    await expect
      .poll(async () => {
        const [tiles] = (await client.getList(ids.list)).items;
        return tiles?.kind === "kanban" && tiles.stage;
      })
      .toBe("todo");
  });

  test("duplicates an item without files straight away", async () => {
    const { items, duplicate } = await showItem({ withFile: false });
    await expect.element(page.getByRole("textbox", { name: "Item name" })).toBeVisible();
    await duplicate();
    await expect.poll(async () => (await items()).length).toBe(2);
    expect(page.getByRole("alertdialog").query()).toBeNull();
  });

  test("says an item's files stay with the original before duplicating it", async () => {
    const { client, ids, items, duplicate } = await showItem({ withFile: true });
    const asking = page.getByRole("alertdialog", {
      name: "Duplicate Landing page without its files?",
    });
    await expect.element(page.getByText("brief.txt")).toBeVisible();
    await duplicate();
    await expect.element(asking.getByText("Files stay with the original.")).toBeVisible();
    await asking.getByRole("button", { name: "Cancel" }).click();
    await expect.element(asking).not.toBeInTheDocument();
    expect(await items()).toHaveLength(1);
    await duplicate();
    await asking.getByRole("button", { name: "Duplicate" }).click();
    await expect.poll(async () => (await items()).length).toBe(2);
    const { attachments } = await client.getList(ids.list);
    expect(attachments.map(({ itemId }) => itemId)).toEqual([ids.item]);
  });

  test("deletes an item from Item options alone, with no second Delete under Save, and closes its page", async () => {
    const { client, items } = await showItem({ withFile: false });
    const deleteItem = client.deleteItem.bind(client);
    Object.assign(client, {
      deleteItem: async (...request: Parameters<typeof deleteItem>) => {
        await nextPaint();
        await nextPaint();
        return deleteItem(...request);
      },
    });
    await expect.element(page.getByRole("button", { name: "Save", exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: "Delete Landing page" }).query()).toBeNull();
    await page.getByRole("button", { name: "Item options" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    const before = routerNavigations().length;
    await page
      .getByRole("alertdialog", { name: "Delete Landing page?" })
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    await expect.poll(items).toEqual([]);
    await expect.poll(() => routerNavigations().slice(before)).toEqual(["back"]);
  });

  test("says an item deleted elsewhere is gone, with the way back to the lists", async () => {
    const { client, ids } = await showItem({ withFile: false });
    await expect
      .element(page.getByRole("textbox", { name: "Item name" }))
      .toHaveValue("Landing page");
    await client.deleteItem(ids.list, ids.item);
    returnToApp();
    await expect.element(page.getByText("This item was deleted.")).toBeVisible();
    const before = routerNavigations().length;
    await page.getByRole("button", { name: "Back to your lists" }).click();
    expect(routerNavigations().slice(before)).toEqual(["/"]);
  });

  test("picks a tag, or adds one from a single row, without repeating Tag", async () => {
    const { client, ids } = await showItem({ withFile: false });
    await page.getByRole("button", { name: "Tag: No tag" }).click();
    await expect.element(page.getByRole("heading", { name: "Tag" })).toBeVisible();
    expect(page.getByText("New tag").query()).toBeNull();
    expect(page.getByText("Add tag").query()).toBeNull();
    const field = page.getByRole("textbox", { name: "New tag" });
    await expect.element(field).toHaveAttribute("placeholder", "New tag");
    const add = page.getByRole("button", { name: "Add tag" });
    await expect.element(add).toBeDisabled();
    await field.fill("Launch");
    await add.click();
    await expect.element(page.getByRole("button", { name: "Tag: Launch" })).toBeVisible();
    expect((await client.getList(ids.list)).tags.map(({ name }) => name)).toEqual(["Launch"]);
  });

  async function showPitchDeck() {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      lists: [{ name: "Side project", kind: "simple", items: [{ name: "Deck" }] }],
      before: async (local) => {
        ids.list = (await local.listLists())[0]!.id;
        ids.item = (await local.getList(ids.list)).items[0]!.id;
      },
    });
    return { items: async () => (await client.getList(ids.list)).items };
  }

  test("Return on the keyboard leaves the form open and only Save saves the item", async () => {
    const { items } = await showPitchDeck();
    const before = routerNavigations().length;
    const name = page.getByRole("textbox", { name: "Item name" });
    await name.fill("");
    await name.click();
    await userEvent.keyboard("Pitch deck{Enter}");
    await page.getByRole("textbox", { name: "Link" }).click();
    await userEvent.keyboard("https://example.com{Enter}");
    await nextPaint();
    expect(await items()).toMatchObject([{ name: "Deck", url: null }]);
    expect(routerNavigations().slice(before)).toEqual([]);
    await page.getByRole("button", { name: "Save" }).click();
    await expect.poll(items).toMatchObject([{ name: "Pitch deck", url: "https://example.com" }]);
  });

  test("Return in Notes starts a new line, and a long name wraps instead of being cut off", async () => {
    const { items } = await showPitchDeck();
    const name = page.getByRole("textbox", { name: "Item name" });
    await expect.element(name).toBeVisible();
    expect(name.element().tagName).toBe("TEXTAREA");
    await name.fill("Ask the designer about the landing page hero and the pricing table");
    await page.getByRole("textbox", { name: "Notes" }).click();
    await userEvent.keyboard("Hero copy{Enter}Pricing table");
    await expect
      .element(page.getByRole("textbox", { name: "Notes" }))
      .toHaveValue("Hero copy\nPricing table");
    await page.getByRole("button", { name: "Save" }).click();
    await expect.poll(items).toMatchObject([{ notes: "Hero copy\nPricing table" }]);
  });
});
