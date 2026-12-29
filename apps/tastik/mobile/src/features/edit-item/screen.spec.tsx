import { choose } from "@quintal/mobile-testing/screen";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { TastikContractError } from "@tastik/client";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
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

  test("says when the item's list didn't load, and Try again opens it", async () => {
    const ids = { list: "", item: "" };
    let loads = false;
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    await show(<Screen />, {
      lists: [{ name: "Market", kind: "simple", items: [{ name: "Milk" }] }],
      before: async (local) => {
        ids.list = (await local.listLists())[0]!.id;
        ids.item = (await local.getList(ids.list)).items[0]!.id;
        const getList = local.getList.bind(local);
        local.getList = (id) =>
          loads ? getList(id) : Promise.reject(new TastikContractError(404, "Not found"));
      },
    });
    const tryAgain = page.getByRole("button", { name: "Try again" });
    await expect.element(tryAgain).toBeVisible();
    loads = true;
    await tryAgain.click();
    await expect.element(page.getByRole("textbox", { name: "Item name" })).toHaveValue("Milk");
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
      .element(page.getByText("This item changed on another device. Review it and save again."))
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

  test("says an item's files stay with the original before duplicating it", async () => {
    const { client, ids, items, duplicate } = await showItem({ withFile: true });
    await expect.element(page.getByText("brief.txt")).toBeVisible();
    await duplicate();
    const asking = page.getByRole("alertdialog");
    await expect.element(asking.getByText("Files stay with the original.")).toBeVisible();
    await asking.getByRole("button", { name: "Duplicate" }).click();
    await expect.poll(async () => (await items()).length).toBe(2);
    const { attachments } = await client.getList(ids.list);
    expect(attachments.map(({ itemId }) => itemId)).toEqual([ids.item]);
  });

  test("a tag added from the item's tag picker is the one it gets", async () => {
    await showItem({ withFile: false });
    await page.getByRole("button", { name: "Tag, No tag" }).click();
    await page.getByRole("button", { name: "New tag" }).click();
    await page.getByRole("textbox", { name: "New tag" }).fill("Launch");
    await page.getByRole("button", { name: "Add tag" }).click();
    await expect.element(page.getByRole("button", { name: "Tag, Launch" })).toBeVisible();
  });

  test("in a mixed list, a simple item becomes one that counts", async () => {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      lists: [{ name: "Trip", kind: "multi", items: [{ name: "Socks" }] }],
      before: async (local) => {
        ids.list = (await local.listLists())[0]!.id;
        ids.item = (await local.getList(ids.list)).items[0]!.id;
      },
    });
    await choose("Kind of item", "Stepper");
    await page.getByRole("button", { name: "Save" }).click();
    await expect
      .poll(async () => (await client.getList(ids.list)).items)
      .toMatchObject([{ name: "Socks", kind: "stepper" }]);
  });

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
    await page.getByRole("button", { name: "To do" }).click();
    await page.getByRole("button", { name: "Save" }).click();
    await expect
      .poll(async () => {
        const [tiles] = (await client.getList(ids.list)).items;
        return tiles?.kind === "kanban" && tiles.stage;
      })
      .toBe("todo");
  });

  test("deletes an item from Item options alone, with no second Delete under Save, and opens its list", async () => {
    const { client, ids, items } = await showItem({ withFile: false });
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
    const before = routerNavigations().length;
    await page.getByRole("button", { name: "Item options" }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.poll(items).toEqual([]);
    expect(routerNavigations().slice(before)).toEqual([`/lists/${ids.list}`]);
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
});
