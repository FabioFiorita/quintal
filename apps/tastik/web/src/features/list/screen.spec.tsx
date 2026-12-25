import { TastikApiError, TastikContractError } from "@tastik/client";
import type { ListSeed } from "@tastik/client/local";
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
      .element(page.getByText("This item changed elsewhere. Review it and save again."))
      .toBeVisible();
  });
  const heading = () => page.getByRole("heading", { level: 1 });
  const saveMessage = (text: string) => page.getByRole("alert").filter({ hasText: text });
  const didntSave = "That didn't save. Try again.";
  const tooFast = "That's a lot of changes at once. Wait a minute and try again.";

  async function openList(lists: ListSeed[], locale?: "en" | "pt-BR") {
    const client = open("/", { lists, locale });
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

  async function showCompleted() {
    await page.getByRole("button", { name: /^Sort and show:/ }).click();
    await page.getByRole("menuitemcheckbox", { name: "Show completed items" }).click();
  }

  test("ticks simple items and counts what's done", async () => {
    const { client, listId } = await openList([
      { name: "Lisbon trip", kind: "simple", items: [{ name: "Passport" }] },
    ]);
    await add("Charger");
    await page.getByRole("checkbox", { name: "Passport" }).click();
    await expect.element(page.getByText("1 of 2 done", { exact: true })).toBeVisible();
    expect((await client.getList(listId)).doneCount).toBe(1);
    expect(document.documentElement.scrollWidth).toBe(1280);
  });

  test("counts stepper items up by their step", async () => {
    const { client, listId } = await openList([
      { name: "Groceries", kind: "stepper", items: [{ name: "Eggs", count: 1, step: 6 }] },
    ]);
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

  test.each([
    ["en", "Edit Phone", "Amount", "Save", "19.99"],
    ["pt-BR", "Editar Phone", "Valor", "Salvar", "19,99"],
  ] as const)(
    "keeps cents when the %s item editor loses focus",
    async (locale, edit, label, save, value) => {
      const { client, listId } = await openList(
        [{ name: "Bills", kind: "calculator", items: [{ name: "Phone" }] }],
        locale,
      );
      await page.getByRole("button", { name: edit }).click();
      const amount = page.getByRole("textbox", { name: label, exact: true });
      await amount.fill(value);
      await userEvent.keyboard("{Tab}");
      await expect.element(amount).toHaveValue(value);
      await page.getByRole("button", { name: save, exact: true }).click();
      await expect
        .poll(async () => (await client.getList(listId)).items[0])
        .toMatchObject({ amount: 19.99 });
    },
  );

  test("shows Brazilian cents in the row, total and both editors", async () => {
    await openList(
      [
        {
          name: "Mercado",
          kind: "calculator",
          items: [
            { name: "Café", amount: 24.9 },
            { name: "Pão", amount: 1 },
          ],
        },
      ],
      "pt-BR",
    );
    await expect.element(page.getByText("25,90", { exact: true })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Café, valor" }))
      .toHaveTextContent("24,90");
    await page.getByRole("button", { name: "Café, valor" }).click();
    await expect.element(page.getByRole("textbox", { name: "Café, valor" })).toHaveValue("24,90");
    await userEvent.keyboard("{Enter}");
    await page.getByRole("button", { name: "Editar Café" }).click();
    await expect
      .element(page.getByRole("textbox", { name: "Valor", exact: true }))
      .toHaveValue("24,90");
  });

  test("shows English cents only when there are any, in the row, total and both editors", async () => {
    await openList([
      {
        name: "Groceries",
        kind: "calculator",
        items: [
          { name: "Coffee", amount: 11.8 },
          { name: "Bread", amount: 12 },
        ],
      },
    ]);
    const price = (name: string) => page.getByRole("button", { name: `${name}, amount` });
    await expect.element(page.getByText("23.80", { exact: true })).toBeVisible();
    await expect.element(page.getByText("11.80", { exact: true })).toBeVisible();
    await expect.element(page.getByText("12", { exact: true })).toBeVisible();
    for (const [name, value] of [
      ["Coffee", "11.80"],
      ["Bread", "12"],
    ] as const) {
      await price(name).click();
      await expect
        .element(page.getByRole("textbox", { name: `${name}, amount` }))
        .toHaveValue(value);
      await userEvent.keyboard("{Enter}");
      await page.getByRole("button", { name: `Edit ${name}` }).click();
      await expect
        .element(page.getByRole("textbox", { name: "Amount", exact: true }))
        .toHaveValue(value);
      await page.getByRole("button", { name: "Close" }).click();
    }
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

  test("moves kanban cards with the keyboard and keeps the order", async () => {
    const { client, listId } = await openList([
      {
        name: "Kitchen",
        kind: "kanban",
        items: [{ name: "Order the sink" }, { name: "Paint the ceiling" }],
      },
    ]);
    const card = page.getByRole("listitem").filter({ hasText: "Order the sink" });
    await expect.element(card).toBeVisible();
    card.element().focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard(" ");
    await expect.element(page.getByText("0 of 2 done", { exact: true })).toBeVisible();
    await expect
      .poll(async () =>
        (await client.getList(listId)).items.map((item) => item.kind === "kanban" && item.stage),
      )
      .toEqual(["todo", "doing"]);
  });

  test("opens a kanban card in the editor and deletes it from its menu", async () => {
    const { client, listId } = await openList([
      { name: "Kitchen", kind: "kanban", items: [{ name: "Order the sink" }, { name: "Tiles" }] },
    ]);
    await page.getByRole("button", { name: "Edit Order the sink" }).click();
    const editor = page.getByRole("complementary", { name: "Edit item" });
    await expect
      .element(editor.getByRole("textbox", { name: "Item name" }))
      .toHaveValue("Order the sink");
    await userEvent.keyboard("{Escape}");
    await expect.element(editor).not.toBeInTheDocument();
    expect(page.getByRole("button", { name: "Delete Tiles" }).query()).toBeNull();
    await page.getByRole("button", { name: "Options for Tiles" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await expect
      .poll(async () => (await client.getList(listId)).items.map((item) => item.name))
      .toEqual(["Order the sink"]);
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

  test("deletes an item", async () => {
    const { client, listId } = await openList([
      { name: "Lisbon trip", kind: "simple", items: [{ name: "Passport" }, { name: "Charger" }] },
    ]);
    await page.getByRole("button", { name: "Options for Charger" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await expect.element(page.getByText("Charger", { exact: true })).not.toBeInTheDocument();
    expect((await client.getList(listId)).items.map((item) => item.name)).toEqual(["Passport"]);
  });

  const rowNames = () =>
    [...document.querySelectorAll("main section ul > li")].map(
      (row) => row.querySelector("button > span")?.textContent,
    );

  test("changes the kind and back, keeping kanban stages", async () => {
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
  });

  test("shows the total by default when changing Simple to Calculator", async () => {
    const { client, listId } = await openList([
      { name: "Trip", kind: "simple", items: [{ name: "Train" }] },
    ]);
    await fromListMenu("Edit list");
    await page.getByRole("radio", { name: "Calculator" }).click();
    await expect.element(page.getByRole("switch", { name: "Show the total" })).toBeChecked();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("button", { name: "Train, amount" }).click();
    await userEvent.keyboard("50{Enter}");
    await expect.element(page.getByText("Total", { exact: true })).toBeVisible();
    await expect.poll(async () => (await client.getList(listId)).showTotal).toBe(true);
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

  test("ticking a price shows how much is ticked and how much is left", async () => {
    await openList([
      {
        name: "Groceries",
        kind: "calculator",
        items: [
          { name: "Coffee", amount: 18.5 },
          { name: "Cheese", amount: 32 },
        ],
      },
    ]);
    const row = (label: string) => page.getByText(label, { exact: true }).element().parentElement;
    await expect.element(page.getByText("Total", { exact: true })).toBeVisible();
    await page.getByRole("checkbox", { name: "Coffee" }).click();
    await expect.element(page.getByText("Ticked", { exact: true })).toBeVisible();
    await expect.poll(() => row("Ticked")).toHaveTextContent("Ticked18.50");
    await expect.poll(() => row("Left")).toHaveTextContent("Left32");
    await expect.element(page.getByText("Total", { exact: true })).not.toBeInTheDocument();
    await page.getByRole("checkbox", { name: "Coffee" }).click();
    await expect.poll(() => row("Total")).toHaveTextContent("Total50.50");
  });

  test("hides the checkboxes and the total when asked", async () => {
    const { client, listId } = await openList([
      { name: "Trip costs", kind: "calculator", items: [{ name: "Flat", amount: 420 }] },
    ]);
    await expect.element(page.getByRole("checkbox", { name: "Flat" })).toBeVisible();
    await expect.element(page.getByText("Total")).toBeVisible();
    await fromListMenu("Edit list");
    await page.getByRole("switch", { name: "Hide checkboxes" }).click();
    await page.getByRole("switch", { name: "Show the total" }).click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect.element(page.getByRole("checkbox", { name: "Flat" })).not.toBeInTheDocument();
    await expect.element(page.getByText("Total")).not.toBeInTheDocument();
    await expect
      .poll(async () => {
        const { hideCheckboxes, showTotal } = await client.getList(listId);
        return { hideCheckboxes, showTotal };
      })
      .toEqual({ hideCheckboxes: true, showTotal: false });
  });

  test("hides completed items and sorts the rest, for this person", async () => {
    const { client, listId } = await openList([
      {
        name: "Groceries",
        kind: "simple",
        items: [{ name: "Apples" }, { name: "Milk", done: true }, { name: "Bread" }],
      },
    ]);
    await showCompleted();
    await expect.poll(rowNames).toEqual(["Apples", "Bread"]);
    await page.getByRole("menuitemradio", { name: "Name" }).click();
    await page.getByRole("menuitemradio", { name: "Z to A" }).click();
    await userEvent.keyboard("{Escape}");
    await expect.poll(rowNames).toEqual(["Bread", "Apples"]);
    await expect
      .poll(async () => (await client.getList(listId)).preferences)
      .toEqual({ showCompleted: false, itemSort: { by: "name", ascending: false } });
  });

  test("says so when every item is done and completed items are hidden", async () => {
    await openList([{ name: "Errands", kind: "simple", items: [{ name: "Post", done: true }] }]);
    await showCompleted();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByText("Everything here is done")).toBeVisible();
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

  test("keeps the list on screen when a change fails and the list can't reload", async () => {
    const { client } = await openList([
      { name: "Groceries", kind: "simple", items: [{ name: "Eggs" }, { name: "Milk" }] },
    ]);
    await expect.element(page.getByRole("checkbox", { name: "Eggs" })).toBeVisible();
    const connection = dropConnection(client, ["getList", "listLists"]);
    client.failNext("updateItem", new TastikContractError(404, "Not found"));
    await page.getByRole("checkbox", { name: "Eggs" }).click();
    await expect.poll(() => connection.failures("getList")).toBeGreaterThan(0);
    await expect.element(saveMessage(didntSave)).toBeVisible();
    await expect.element(heading()).toHaveTextContent("Groceries");
    await expect.element(page.getByRole("checkbox", { name: "Eggs" })).not.toBeChecked();
    await expect.element(page.getByRole("checkbox", { name: "Milk" })).toBeVisible();
    await expect.element(page.getByText("This list didn't open.")).not.toBeInTheDocument();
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

  test("says when changes come too fast, for a kanban move and a deleted item", async () => {
    const tooMany = () => new TastikApiError(429, { error: "too_many_changes" });
    const { client, listId } = await openList([
      { name: "Kitchen", kind: "kanban", items: [{ name: "Order the sink" }] },
    ]);
    client.failNext("moveItem", tooMany());
    const card = page.getByRole("listitem").filter({ hasText: "Order the sink" });
    await expect.element(card).toBeVisible();
    card.element().focus();
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{ArrowRight}");
    await userEvent.keyboard(" ");
    await expect.element(saveMessage(tooFast)).toBeVisible();
    const [sink] = (await client.getList(listId)).items;
    expect(sink?.kind === "kanban" && sink.stage).toBe("todo");
    client.failNext("deleteItem", tooMany());
    await page.getByRole("button", { name: "Options for Order the sink" }).click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await expect.element(saveMessage(tooFast)).toBeVisible();
    await expect.element(page.getByText("Order the sink", { exact: true })).toBeVisible();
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
      .element(saveMessage("This item changed elsewhere. Review it and save again."))
      .toBeVisible();
    await expect.element(page.getByRole("checkbox", { name: "Milk" })).toBeChecked();
    await expect.element(input).toHaveValue("Coffee");
    expect((await client.getList(listId)).items).toMatchObject([{ name: "Milk", done: true }]);
  });

  test("a lost response followed by a rename never offers to undo the replay", async () => {
    const { client, listId } = await openList([
      { name: "Market", kind: "simple", items: [{ name: "Tea" }] },
    ]);
    const write = client.createItem.bind(client);
    let attempts = 0;
    client.createItem = async (...args) => {
      const item = await write(...args);
      if (++attempts === 1) {
        await client.updateItem(listId, item.id, { name: "Decaf", version: item.version });
        throw new TypeError("Lost response");
      }
      return item;
    };
    await page.getByRole("textbox", { name: "New item" }).fill("Coffee");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Decaf", { exact: true })).toBeVisible();
    expect(attempts).toBe(2);
    expect(page.getByRole("button", { name: "Undo", exact: true }).query()).toBeNull();
    expect((await client.getList(listId)).items.map((item) => item.name)).toEqual(["Tea", "Decaf"]);
  });

  test("undo addition is removed on sign out", async () => {
    await openList([{ name: "Market", kind: "simple" }]);
    await add("Milk");
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await expect.element(undo).toBeVisible();
    const account = page.getByRole("button", { name: /^Your account:/ });
    await expect.element(account).toBeVisible();
    const box = account.element().getBoundingClientRect();
    const center = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    expect(account.element().contains(center)).toBe(true);
    await account.click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect
      .element(page.getByRole("button", { name: "I already have an account" }))
      .toBeVisible();
    await expect.element(undo).not.toBeInTheDocument();
  });

  test("undo addition leaves with its list", async () => {
    const { client, listId } = await openList([
      { name: "Market", kind: "simple" },
      { name: "Trips", kind: "simple" },
    ]);
    await add("Milk");
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await expect.element(undo).toBeVisible();
    const other = (await client.listLists()).find((list) => list.id !== listId)!;
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId: other.id } });
    await expect.element(undo).not.toBeInTheDocument();
    expect((await client.getList(listId)).items).toMatchObject([{ name: "Milk" }]);
  });

  test("can retry a refused add without undoing a newer tick or replacing the next draft", async () => {
    const lists = [{ name: "Groceries", kind: "simple" as const, items: [{ name: "Eggs" }] }];
    const { client, listId } = await openList(lists);
    const field = page.getByRole("textbox", { name: "New item" });
    const gate = Promise.withResolvers<never>();
    const tick = client.holdNext("updateItem");
    const original = client.createItem.bind(client);
    client.createItem = () => gate.promise;
    await field.fill("Rice");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Rice", { exact: true })).toBeVisible();
    const eggs = page.getByRole("checkbox", { name: "Eggs" });
    await eggs.click();
    await expect.element(eggs).toBeChecked();
    await field.fill("Tea");
    client.createItem = original;
    gate.reject(new TastikApiError(409, { error: "item_limit_reached" }));
    await expect.element(page.getByRole("checkbox", { name: "Rice" })).not.toBeInTheDocument();
    expect(eggs.element().getAttribute("aria-checked")).toBe("true");
    tick();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect
      .poll(async () => (await client.getList(listId)).items)
      .toMatchObject([{ name: "Eggs", done: true }, { name: "Rice" }]);
    await expect.element(field).toHaveValue("Tea");
    await expect.element(page.getByRole("button", { name: "Try again" })).not.toBeInTheDocument();
  });

  test("says once, under the add field, why a new item didn't save", async () => {
    const { client, listId } = await openList([
      { name: "Groceries", kind: "simple", items: [{ name: "Eggs" }] },
    ]);
    const full = "This list holds as many items as it can. Delete some to add more.";
    client.failNext("createItem", new TastikApiError(409, { error: "item_limit_reached" }));
    await page.getByRole("textbox", { name: "New item" }).fill("Milk");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("checkbox", { name: "Milk" })).not.toBeInTheDocument();
    const messages = page.getByRole("region", { name: "Groceries" }).getByRole("alert");
    await expect.poll(() => messages.elements().length).toBeGreaterThan(0);
    const alerts = messages.elements();
    expect(alerts.map((alert) => alert.textContent)).toEqual([full]);
    const field = page.getByRole("textbox", { name: "New item" }).element();
    const eggs = page.getByRole("checkbox", { name: "Eggs" }).element();
    expect(field.compareDocumentPosition(alerts[0]!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(alerts[0]!.compareDocumentPosition(eggs)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(messages).not.toBeInTheDocument();
    expect((await client.getList(listId)).items.map((item) => item.name)).toContain("Milk");
  });

  test("says when renaming the list didn't work", async () => {
    const { client, listId } = await openList([{ name: "Lisbon", kind: "simple" }]);
    client.failNext("updateList", new Error("The connection dropped."));
    await fromListMenu("Edit list");
    await page.getByRole("textbox", { name: "Name" }).fill("Lisbon, May");
    await page.getByRole("button", { name: "Save" }).click();
    await expect.element(saveMessage(didntSave)).toBeVisible();
    expect((await client.getList(listId)).name).toBe("Lisbon");
  });

  test("deleting the open list leaves at once, and a refused delete brings it back and says why", async () => {
    const { client, listId } = await openList([
      { name: "Old list", kind: "simple" },
      { name: "Trip", kind: "simple" },
    ]);
    const deleted = (await client.getList(listId)).name;
    await expect.element(heading()).toHaveTextContent(deleted);
    const next = deleted === "Trip" ? "Old list" : "Trip";
    const link = page.getByRole("list", { name: "Your lists" }).getByRole("link", {
      name: deleted,
    });
    const answer = Promise.withResolvers<never>();
    client.deleteList = () => answer.promise;
    await fromListMenu("Delete list");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.element(heading()).toHaveTextContent(next);
    await expect.element(link).not.toBeInTheDocument();
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();

    answer.reject(new TypeError("Something broke"));
    const notice = page.getByRole("alertdialog", { name: didntSave });
    await expect.element(notice).toBeVisible();
    await notice.getByRole("button", { name: "Close" }).click();
    await expect.element(link).toBeVisible();
    await expect.element(heading()).toHaveTextContent(next);
  });

  test("a delete refused at once still says why", async () => {
    const { client } = await openList([{ name: "Old list", kind: "simple" }]);
    client.failNext("deleteList", new Error("The connection dropped."));
    await fromListMenu("Delete list");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.element(page.getByRole("alertdialog", { name: didntSave })).toBeVisible();
    expect((await client.listLists()).map(({ name }) => name)).toEqual(["Old list"]);
  });

  test("a delete tried offline keeps the list open and stops complaining once back online", async () => {
    const { client } = await openList([{ name: "Old list", kind: "simple" }]);
    await expect.element(heading()).toHaveTextContent("Old list");
    onlineManager.setOnline(false);
    await fromListMenu("Delete list");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    const note = saveMessage("This change needs a connection.");
    await expect.element(note).toBeVisible();
    await expect.element(heading()).toHaveTextContent("Old list");
    onlineManager.setOnline(true);
    await expect.element(note).not.toBeInTheDocument();
    expect((await client.listLists()).map(({ name }) => name)).toEqual(["Old list"]);
  });

  test("an item's name that doesn't fit its row ends in an ellipsis", async () => {
    await page.viewport(390, 664);
    const name = "A very long item name that never fits on one line of a phone";
    await openList([{ name: "Errands", kind: "simple", items: [{ name }] }]);
    const text = page.getByText(name, { exact: true });
    await expect.element(text).toBeVisible();
    const shown = text.element();
    expect(getComputedStyle(shown).textOverflow).toBe("ellipsis");
    expect(shown.scrollWidth).toBeGreaterThan(shown.clientWidth);
    expect(document.documentElement.scrollWidth).toBe(390);
  });

  test("the note about an added item steps aside for Save in the item editor on a short phone", async () => {
    await page.viewport(390, 664);
    const { client, listId } = await openList([{ name: "Groceries", kind: "stepper" }]);
    await add("Eggs");
    const undo = page.getByRole("button", { name: "Undo", exact: true });
    await expect.element(undo).toBeVisible();
    await page.getByRole("button", { name: "Edit Eggs" }).click();
    const editor = page.getByRole("dialog");
    await editor.getByRole("textbox", { name: "Item name" }).fill("Brown eggs");
    expect(undo.query()).toBeNull();
    const save = editor.getByRole("button", { name: "Save", exact: true });
    save.element().scrollIntoView({ block: "nearest" });
    const { left, top, width, height } = save.element().getBoundingClientRect();
    const tapped = document.elementFromPoint(left + width / 2, top + height / 2);
    expect(tapped?.closest("button")).toBe(save.element());
    await save.click();
    await expect
      .poll(async () => (await client.getList(listId)).items.map((item) => item.name))
      .toEqual(["Brown eggs"]);
  });
});
