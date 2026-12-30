import type { ListSeed } from "@tastik/client/sandbox";
import { TastikContractError } from "@tastik/client";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { dropConnection, useTestApp } from "../../testing.tsx";

describe("a list", () => {
  const { state, open } = useTestApp(1280);

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  test("keeps a newer amount when the list refreshes during inline editing", async () => {
    const { client, listId } = await openList([
      {
        name: "Trip",
        kind: "calculator",
        showTotal: true,
        items: [
          { name: "Train", amount: 10 },
          { name: "Taxi", amount: 3 },
        ],
      },
    ]);
    const [train] = (await client.getList(listId)).items;
    await page.getByRole("button", { name: "Train, amount" }).click();
    await userEvent.keyboard("14");
    await client.updateItem(listId, train!.id, { amount: 25, version: train!.version });
    await expect.element(page.getByText("28", { exact: true })).toBeVisible();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("button", { name: "Train, amount" })).toBeVisible();
    expect((await client.getList(listId)).items[0]).toMatchObject({ amount: 25 });
    await expect
      .element(page.getByText("This item changed on another device. Review it and save again."))
      .toBeVisible();
  });
  const heading = () => page.getByRole("heading", { level: 1 });
  const saveMessage = (text: string) => page.getByRole("alert").filter({ hasText: text });
  const didntSave = "That didn't save. Try again.";

  async function openList(lists: ListSeed[], locale?: "en" | "pt-BR") {
    const client = await open("/", { lists, locale });
    const [summary] = await client.listLists();
    await state.router.router.navigate({
      to: "/lists/$listId",
      params: { listId: summary?.id ?? "" },
    });
    return { client, listId: summary?.id ?? "" };
  }

  async function add(name: string) {
    await page.getByRole("textbox", { name: "New item" }).fill(name);
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText(name, { exact: true })).toBeVisible();
  }

  async function fromListMenu(action: string) {
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: action }).click();
  }

  test("ticks simple items and counts what's done", async () => {
    const { client, listId } = await openList([
      { name: "Lisbon trip", kind: "simple", items: [{ name: "Passport" }] },
    ]);
    await add("Charger");
    await page.getByRole("checkbox", { name: "Passport" }).click();
    await expect.element(page.getByText("1 of 2 done", { exact: true })).toBeVisible();
    expect((await client.getList(listId)).doneCount).toBe(1);
  });

  test("counts stepper items by their step, and down to 0 from less than one step", async () => {
    const { client, listId } = await openList([
      {
        name: "Groceries",
        kind: "stepper",
        items: [
          { name: "Eggs", count: 1, step: 6 },
          { name: "Milk", count: 2, step: 6 },
        ],
      },
    ]);
    await page.getByRole("button", { name: "Milk, fewer" }).click();
    await expect
      .poll(async () => (await client.getList(listId)).items[1])
      .toMatchObject({ count: 0 });
    await page.getByRole("button", { name: "Eggs, more" }).click();
    await expect.element(page.getByText("7", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Edit Eggs" }).click();
    await page.getByRole("textbox", { name: "Step" }).fill("0.5");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("button", { name: "Eggs, fewer" }).click();
    await expect.element(page.getByText("6.5", { exact: true })).toBeVisible();
    await expect
      .poll(async () => (await client.getList(listId)).items[0])
      .toMatchObject({ count: 6.5 });
  });

  test("keeps cents typed with a comma when the item editor loses focus", async () => {
    const { client, listId } = await openList(
      [{ name: "Bills", kind: "calculator", items: [{ name: "Phone" }] }],
      "pt-BR",
    );
    await page.getByRole("button", { name: "Editar Phone" }).click();
    const amount = page.getByRole("textbox", { name: "Valor", exact: true });
    await amount.fill("19,99");
    await userEvent.keyboard("{Tab}");
    await expect.element(amount).toHaveValue("19,99");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect
      .poll(async () => (await client.getList(listId)).items[0])
      .toMatchObject({ amount: 19.99 });
  });

  test("adds up amounts and writes a refund with a minus sign", async () => {
    const { client, listId } = await openList([
      { name: "Trip costs", kind: "calculator", items: [{ name: "Flat", amount: 420 }] },
    ]);
    await add("Museum refund");
    await page.getByRole("button", { name: "Museum refund, amount" }).click();
    await userEvent.keyboard("-18{Enter}");
    await expect
      .element(page.getByRole("button", { name: "Museum refund, amount" }))
      .toHaveTextContent("−18");
    await expect.element(page.getByText("402", { exact: true })).toBeVisible();
    await expect
      .poll(async () => (await client.getList(listId)).items[1])
      .toMatchObject({ amount: -18 });
  });

  test("mixes kinds of item in a multi list", async () => {
    const { client, listId } = await openList([{ name: "Moving house", kind: "multi" }]);
    await page.getByRole("button", { name: "Kind of item: Simple" }).click();
    await page.getByRole("menuitemradio", { name: "Calculator" }).click();
    await add("Deposit");
    await page.getByRole("button", { name: "Kind of item: Calculator" }).click();
    await page.getByRole("menuitemradio", { name: "Kanban" }).click();
    await add("Pack the books");
    const move = page.getByRole("button", { name: "Pack the books: To do. Move to Doing" });
    const name = page.getByRole("button", { name: "Edit Pack the books" });
    await expect.element(move).toBeVisible();
    const following = move.element().compareDocumentPosition(name.element());
    expect(following & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const circle = move.element().getBoundingClientRect();
    const beside = document.elementFromPoint(circle.left - 5, circle.top + circle.height / 2);
    expect(beside?.closest("button")).toBe(move.element());
    (beside as HTMLElement).click();
    await expect.element(page.getByRole("button", { name: "Deposit, amount" })).toBeVisible();
    await expect
      .poll(async () => (await client.getList(listId)).items.map((item) => item.kind))
      .toEqual(["calculator", "kanban"]);
    const finish = page.getByRole("button", { name: "Pack the books: Doing. Move to Done" });
    await finish.click();
    await expect
      .poll(async () =>
        (await client.getList(listId)).items.map((item) => item.kind === "kanban" && item.stage),
      )
      .toEqual([false, "done"]);
    expect(page.getByRole("button", { name: /^Pack the books: Done/ }).query()).toBeNull();
    await expect.element(page.getByRole("img", { name: "Done" })).toBeVisible();
  });

  test("changes the kind and back, keeping kanban stages, and shows a card added elsewhere", async () => {
    const { client, listId } = await openList([
      {
        name: "Kitchen",
        kind: "kanban",
        items: [{ name: "Order the sink", stage: "done" }, { name: "Paint the ceiling" }],
      },
    ]);
    await fromListMenu("Edit list");
    await page.getByRole("radio", { name: "Simple" }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect.element(page.getByText("1 of 2 done", { exact: true })).toBeVisible();
    await fromListMenu("Edit list");
    await page.getByRole("radio", { name: "Kanban" }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect
      .poll(async () =>
        (await client.getList(listId)).items.map((item) => item.kind === "kanban" && item.stage),
      )
      .toEqual(["done", "todo"]);
    await client.createItem(listId, { id: client.newId(), name: "Tiles", stage: "doing" });
    await expect.element(page.getByRole("button", { name: "Edit Tiles" })).toBeVisible();
  });

  test("keeps a hidden Multi total until the owner turns it on from Sort and show", async () => {
    const { client, listId } = await openList([
      {
        name: "Trip",
        kind: "multi",
        showTotal: false,
        items: [{ name: "Train", kind: "calculator", amount: 50 }],
      },
    ]);
    await fromListMenu("Edit list");
    await page.getByRole("radio", { name: "Calculator" }).click();
    await expect.element(page.getByRole("switch", { name: "Show the total" })).not.toBeChecked();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("button", { name: /^Sort and show:/ }).click();
    await page.getByRole("menuitemcheckbox", { name: "Show the total" }).click();
    await expect.element(page.getByText("Total", { exact: true })).toBeVisible();
    await expect.poll(async () => (await client.getList(listId)).showTotal).toBe(true);
  });

  test("renaming a list preserves a conversion made while the dialog was open", async () => {
    const { client, listId } = await openList([
      { name: "Trip", kind: "simple", items: [{ name: "Train" }] },
    ]);
    await fromListMenu("Edit list");
    await page.getByRole("textbox", { name: "Name" }).fill("Journey");
    await client.updateList(listId, { kind: "calculator", showTotal: true });
    await expect.poll(() => document.querySelector('[aria-label="Train, amount"]')).not.toBeNull();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect.poll(async () => (await client.getList(listId)).name).toBe("Journey");
    expect(await client.getList(listId)).toMatchObject({ kind: "calculator", showTotal: true });
  });

  test("deletes the list after asking, and returns to the lists", async () => {
    const { client } = await openList([{ name: "Old list", kind: "simple" }]);
    await fromListMenu("Delete list");
    await expect.element(page.getByRole("alertdialog", { name: "Delete Old list?" })).toBeVisible();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Your lists");
    expect(await client.listLists()).toEqual([]);
  });

  test("keeps a tick and tries it again while the connection fails, then saves it", async () => {
    const { client, listId } = await openList([
      { name: "Groceries", kind: "simple", items: [{ name: "Eggs" }, { name: "Milk" }] },
    ]);
    const eggs = page.getByRole("checkbox", { name: "Eggs" });
    const connection = dropConnection(client, ["updateItem"]);
    await eggs.click();
    await expect.poll(() => connection.failures("updateItem")).toBeGreaterThan(1);
    await expect.element(eggs).toBeChecked();
    await expect.element(saveMessage(didntSave)).not.toBeInTheDocument();
    connection.restore();
    await expect.poll(async () => (await client.getList(listId)).doneCount).toBe(1);
    await expect.element(eggs).toBeChecked();
  });

  test("says a refused tick didn't save, puts it back, and clears the message once a change saves", async () => {
    const { client, listId } = await openList([
      { name: "Groceries", kind: "simple", items: [{ name: "Eggs" }, { name: "Milk" }] },
    ]);
    const eggs = page.getByRole("checkbox", { name: "Eggs" });
    client.failNext("updateItem", new TastikContractError(404, "Not found"));
    await eggs.click();
    await expect.element(saveMessage(didntSave)).toBeVisible();
    await expect.element(eggs).not.toBeChecked();
    await page.getByRole("checkbox", { name: "Milk" }).click();
    await expect.element(saveMessage(didntSave)).not.toBeInTheDocument();
    expect((await client.getList(listId)).doneCount).toBe(1);
  });

  test("says the list is gone as soon as it's deleted elsewhere", async () => {
    const { client, listId } = await openList([
      { name: "Groceries", kind: "simple", items: [{ name: "Eggs" }] },
    ]);
    await expect.element(heading()).toHaveTextContent("Groceries");
    await client.deleteList(listId);
    await expect.element(heading()).toHaveTextContent("You don't have this list anymore.");
    await expect.element(page.getByRole("link", { name: "Back to your lists" })).toBeVisible();
  });

  test("undo addition keeps the previous row, next draft and focus", async () => {
    const { client, listId } = await openList([
      { name: "Market", kind: "simple", items: [{ name: "Tea" }] },
    ]);
    const entry = page.getByRole("textbox", { name: "New item" });
    for (const name of ["Milk", "Salt"]) {
      await entry.fill(name);
      await userEvent.keyboard("{Enter}");
      await expect.element(page.getByRole("checkbox", { name })).toBeVisible();
    }
    await entry.fill("Pears");
    expect(entry.element()).toHaveFocus();
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await expect.element(undo).toBeVisible();
    await undo.click();
    await expect
      .poll(async () => (await client.getList(listId)).items.map((i) => i.name))
      .toEqual(["Tea", "Milk"]);
    await expect.element(entry).toHaveValue("Pears");
  });

  test("ITM-6: Undo puts a deleted item back in its place, with its fields", async () => {
    const { client, listId } = await openList([
      {
        name: "Market",
        kind: "calculator",
        items: [
          { name: "Tea" },
          { name: "Milk", amount: 4.5, count: 2, done: true },
          { name: "Salt" },
        ],
      },
    ]);
    const items = async () => (await client.getList(listId)).items;
    const names = async () => (await items()).map(({ name }) => name);
    const [, milk] = await items();
    await page.getByRole("button", { name: "Options for Milk" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await expect.poll(names).toEqual(["Tea", "Salt"]);
    await expect.element(page.getByText("Item deleted")).toBeVisible();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(names).toEqual(["Tea", "Milk", "Salt"]);
    const { createdAt: _createdAt, updatedAt: _updatedAt, ...kept } = milk!;
    expect((await items())[1]).toMatchObject(kept);
  });

  test("undo addition refuses a changed item and keeps the next draft", async () => {
    const { client, listId } = await openList([{ name: "Market", kind: "simple" }]);
    await add("Milk");
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await expect.element(undo).toBeVisible();
    const [milk] = (await client.getList(listId)).items;
    await client.updateItem(listId, milk!.id, { done: true });
    const input = page.getByRole("textbox", { name: "New item" });
    await input.fill("Coffee");
    await undo.click();
    await expect
      .element(saveMessage("This item changed on another device. Review it and save again."))
      .toBeVisible();
    await expect.element(page.getByRole("checkbox", { name: "Milk" })).toBeChecked();
    await expect.element(input).toHaveValue("Coffee");
    expect((await client.getList(listId)).items).toMatchObject([{ name: "Milk", done: true }]);
  });
});
