import { TastikApiError } from "@tastik/client";
import type { LocalTastikClient } from "@tastik/client/local";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { onlineManager } from "@tanstack/react-query";
import { describe, expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "./screen.tsx";

describe("a list on the phone", () => {
  const { show } = useTestScreen();

  test("shows an imported mixed list's hidden total only after the owner asks", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [
          {
            name: "Weekend",
            kind: "multi",
            showTotal: false,
            items: [{ kind: "calculator", name: "Coffee", amount: 24 }],
          },
        ],
      },
    );
    await page.getByRole("button", { name: "Sort and show" }).click();
    const total = page.getByRole("button", { name: "Show the total" });
    expect(total.element()).toHaveAttribute("aria-pressed", "false");
    await total.click();
    await expect.poll(async () => (await client.listLists())[0]?.showTotal).toBe(true);
    await expect.element(page.getByText("Total", { exact: true })).toBeVisible();
  });

  test("on Android, sorting by name keeps the menu open to choose the direction", async () => {
    setPlatform("android");
    onTestFinished(() => setPlatform("ios"));
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      lists: [{ name: "Groceries", kind: "simple", items: [{ name: "Milk" }] }],
    });
    await page.getByRole("button", { name: "Sort and show" }).click();
    await page.getByRole("button", { name: "Name" }).click();
    await expect.element(page.getByRole("button", { name: "A to Z" })).toBeVisible();
  });

  test.each([
    { locale: "en", total: "Total", ticked: "Ticked", left: "Left", price: "18.50", rest: "32" },
    {
      locale: "pt-BR",
      total: "Total",
      ticked: "Marcado",
      left: "Falta",
      price: "18,50",
      rest: "32,00",
    },
  ] as const)(
    "ticking a price shows how much is ticked and how much is left in $locale",
    async ({ locale, total, ticked, left, price, rest }) => {
      await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
        locale,
        lists: [
          {
            name: "Groceries",
            kind: "calculator",
            items: [
              { name: "Coffee", count: 2, amount: 9.25 },
              { name: "Cheese", amount: 32 },
            ],
          },
        ],
      });
      const row = (label: string) => page.getByText(label, { exact: true }).element().parentElement;
      await expect.element(page.getByText(total, { exact: true })).toBeVisible();
      await page.getByRole("checkbox", { name: "Coffee" }).click();
      await expect.element(page.getByText(ticked, { exact: true })).toBeVisible();
      await expect.poll(() => row(ticked)).toHaveTextContent(`${ticked}${price}`);
      await expect.poll(() => row(left)).toHaveTextContent(`${left}${rest}`);
      expect(page.getByText(total, { exact: true }).query()).toBeNull();
    },
  );

  test.each([
    { locale: "en", spoken: "Flat, amount 3 × 420.50" },
    { locale: "pt-BR", spoken: "Flat, valor 3 × 420,50" },
  ] as const)("an amount is read out with its item in $locale", async ({ locale, spoken }) => {
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      locale,
      lists: [
        { name: "Trip", kind: "calculator", items: [{ name: "Flat", count: 3, amount: 420.5 }] },
      ],
    });
    await page.getByRole("button", { name: spoken, exact: true }).click();
    expect(routerNavigations().at(-1)).toMatch(/^\/lists\/.+\/items\/.+/);
  });

  test("SHR-11: pulling down an open list shows items added elsewhere", async () => {
    const ids = { list: "" };
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }] }],
        before: async (local) => {
          ids.list = (await local.listLists())[0]?.id ?? "";
        },
      },
    );
    await expect.element(page.getByText("Dishes")).toBeVisible();
    await client.createItem(ids.list, { id: crypto.randomUUID(), name: "Lawn" });
    const control = page.getByTestId("refresh-control");
    await expect.element(control).toBeInTheDocument();
    (control.element() as unknown as { pull: () => void }).pull();
    await expect.element(page.getByText("Lawn")).toBeVisible();
  });

  async function changedElsewhere(change: (client: LocalTastikClient, listId: string) => unknown) {
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }, { name: "Lawn" }] }],
      },
    );
    await expect.element(page.getByText("Dishes")).toBeVisible();
    const [list] = await client.listLists();
    return {
      client,
      listId: list!.id,
      pull: async () => {
        await change(client, list!.id);
        const control = page.getByTestId("refresh-control").element();
        (control as unknown as { pull: () => void }).pull();
      },
    };
  }

  test("a list the person was removed from stops showing its saved copy", async () => {
    const { pull } = await changedElsewhere((client) => {
      client.getList = async () => {
        throw new TastikApiError(404, { error: "list_not_found" });
      };
    });
    await pull();
    await expect.element(page.getByRole("button", { name: "Back to your lists" })).toBeVisible();
    await expect.element(page.getByText("Dishes")).not.toBeInTheDocument();
  });

  test("a selected item that gets hidden isn't deleted with the others", async () => {
    const { client, listId, pull } = await changedElsewhere(async (elsewhere, id) => {
      const lawn = (await elsewhere.getList(id)).items.find(({ name }) => name === "Lawn");
      await elsewhere.updateItem(id, lawn!.id, { done: true });
      await elsewhere.updateListPreferences(id, { showCompleted: false });
    });
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("button", { name: "Select items" }).click();
    await page.getByRole("checkbox", { name: "Select Dishes" }).click();
    await page.getByRole("checkbox", { name: "Select Lawn" }).click();
    await pull();
    await expect.element(page.getByText("Lawn")).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect
      .poll(async () => (await client.getList(listId)).items.map(({ name }) => name))
      .toEqual(["Lawn"]);
  });

  test("keeps typing after each add and closes the keyboard on empty Done", async () => {
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      lists: [{ name: "Groceries", kind: "simple" }],
    });
    const input = page.getByRole("textbox", { name: "Add an item" });
    await input.click();
    for (const item of ["Milk", "Bread"]) {
      await userEvent.keyboard(`${item}{Enter}`);
      await expect.element(page.getByText(item, { exact: true })).toBeVisible();
      expect(input.element()).toHaveFocus();
    }
    await userEvent.keyboard("{Enter}");
    expect(input.element()).not.toHaveFocus();
  });

  test("a kanban item in a multi list starts, then is marked done, and stays done", async () => {
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      lists: [
        { name: "Moving", kind: "multi", items: [{ name: "Pack the books", kind: "kanban" }] },
      ],
    });
    await expect.element(page.getByText("To do", { exact: true })).toBeVisible();
    const circle = page.getByRole("button", { name: "Pack the books: To do. Move to Doing" });
    const name = page.getByRole("button", { name: "Edit Pack the books" });
    const following = circle.element().compareDocumentPosition(name.element());
    expect(following & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await circle.click();
    await expect.element(page.getByText("Doing", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Pack the books: Doing. Move to Done" }).click();
    await expect.element(page.getByText("Done", { exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: /^Pack the books: Done/ }).query()).toBeNull();
    await expect.element(page.getByLabelText("Done", { exact: true })).toBeVisible();
  });

  test("a card's circle in a multi list leaves the card where it is, and waits for the connection", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [
          {
            name: "Moving",
            kind: "multi",
            items: [{ name: "Pack the books", kind: "kanban" }, { name: "Call the movers" }],
          },
        ],
      },
    );
    const [list] = await client.listLists();
    const saved = async () => (await client.getList(list!.id)).items;
    const circle = page.getByRole("button", { name: "Pack the books: To do. Move to Doing" });
    await expect.element(circle).toBeVisible();
    onlineManager.setOnline(false);
    onTestFinished(() => onlineManager.setOnline(true));
    await circle.click();
    await expect.element(page.getByText("Doing", { exact: true })).toBeVisible();
    onlineManager.setOnline(true);
    await expect
      .poll(saved)
      .toMatchObject([{ name: "Pack the books", stage: "doing" }, { name: "Call the movers" }]);
  });

  test("on a kanban board, cards advance one stage and a done card has no advance button", async () => {
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      lists: [
        {
          name: "Kitchen",
          kind: "kanban",
          items: [
            { name: "Order the sink" },
            { name: "Paint the ceiling", stage: "doing" },
            { name: "Measure", stage: "done" },
          ],
        },
      ],
    });
    await expect.poll(() => stageCount("Done")).toBe("1");
    await expect.element(page.getByText("Measure", { exact: true })).toBeVisible();
    expect(page.getByRole("button", { name: /^Measure: Done/ }).query()).toBeNull();
    await page.getByRole("button", { name: "Paint the ceiling: Doing. Move to Done" }).click();
    await expect.poll(() => stageCount("Done")).toBe("2");
    expect(page.getByRole("button", { name: /^Paint the ceiling: Done/ }).query()).toBeNull();
    await page.getByRole("button", { name: "Order the sink: To do. Move to Doing" }).click();
    await expect.poll(() => stageCount("Doing")).toBe("1");
    expect(stageCount("To do")).toBe("0");
  });

  test("a tagged card on a kanban board shows its tag, until the board shows one tag only", async () => {
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      lists: [
        { name: "Kitchen", kind: "kanban", items: [{ name: "Order the sink" }, { name: "Tiles" }] },
      ],
      before: async (local) => {
        const listId = (await local.listLists())[0]?.id ?? "";
        const [sink] = (await local.getList(listId)).items;
        const tag = await local.createTag(listId, { id: crypto.randomUUID(), name: "Plumber" });
        await local.bulkItems(listId, {
          action: "tag",
          itemIds: [sink?.id ?? ""],
          tagId: tag.id,
        });
      },
    });
    const card = page.getByRole("button", { name: /^Edit Order the sink/ });
    await expect.element(card.getByText("Plumber")).toBeVisible();
    await expect.element(card).toHaveAccessibleName("Edit Order the sink, Plumber");
    expect(
      page.getByRole("button", { name: "Edit Tiles" }).getByText("Plumber").query(),
    ).toBeNull();
    await page.getByRole("button", { name: "Plumber", exact: true }).click();
    await expect.element(card.getByText("Plumber")).not.toBeInTheDocument();
    await expect.element(card).toHaveAccessibleName("Edit Order the sink");
  });

  test("a kanban list in My order is dragged to reorder within each stage", async () => {
    const ids = { list: "" };
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [
          {
            name: "Kitchen",
            kind: "kanban",
            items: [
              { name: "Order the sink" },
              { name: "Tiles" },
              { name: "Paint the ceiling", stage: "doing" },
              { name: "Grout" },
            ],
          },
        ],
        before: async (local) => {
          ids.list = (await local.listLists())[0]?.id ?? "";
        },
      },
    );
    for (const name of ["Order the sink", "Tiles", "Grout"])
      await expect.element(page.getByRole("button", { name: `Move ${name}` })).toBeVisible();
    expect(page.getByRole("button", { name: "Move Paint the ceiling" }).query()).toBeNull();

    const stored = async () =>
      (await client.getList(ids.list)).items.map((item) =>
        item.kind === "kanban" ? `${item.name} (${item.stage})` : item.name,
      );
    const rows = ["To do", "Order the sink", "Tiles", "Grout", "Doing", "Paint the ceiling"];
    dragRow([...rows, "Done"], "Grout", "Order the sink");
    await expect
      .poll(stored)
      .toEqual([
        "Grout (todo)",
        "Order the sink (todo)",
        "Tiles (todo)",
        "Paint the ceiling (doing)",
      ]);
    const afterGrout = ["To do", "Grout", "Order the sink", "Tiles", "Doing"];
    dragRow([...afterGrout, "Paint the ceiling", "Done"], "Tiles", "Paint the ceiling");
    await expect
      .poll(stored)
      .toEqual([
        "Grout (todo)",
        "Order the sink (todo)",
        "Tiles (todo)",
        "Paint the ceiling (doing)",
      ]);
  });

  test("an item's checkbox is its own control beside the row, so VoiceOver can tick it", async () => {
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      lists: [{ name: "Groceries", kind: "simple", items: [{ name: "Lemons" }] }],
    });
    const checkbox = page.getByRole("checkbox", { name: "Lemons" });
    await expect.element(checkbox).not.toBeChecked();
    expect(checkbox.element().parentElement?.closest("button")).toBeNull();
    await checkbox.click();
    await expect.element(checkbox).toBeChecked();
    expect(routerNavigations()).toEqual([]);
  });

  test("in a list with tags on Manual, every row has a handle and moves within its tag", async () => {
    const ids = { list: "" };
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [
          {
            name: "Chores",
            kind: "simple",
            items: [{ name: "Dishes" }, { name: "Lawn" }, { name: "Laundry" }, { name: "Windows" }],
          },
        ],
        before: async (local) => {
          const [list] = await local.listLists();
          ids.list = list?.id ?? "";
          const home = crypto.randomUUID();
          await local.createTag(ids.list, { id: home, name: "Home" });
          const [dishes, , laundry] = (await local.getList(ids.list)).items;
          await local.bulkItems(ids.list, {
            action: "tag",
            itemIds: [dishes?.id ?? "", laundry?.id ?? ""],
            tagId: home,
          });
        },
      },
    );
    await expect.element(page.getByText("No tag", { exact: true })).toBeVisible();
    for (const name of ["Dishes", "Laundry", "Lawn", "Windows"])
      await expect.element(page.getByRole("button", { name: `Move ${name}` })).toBeVisible();

    const names = async () => (await client.getList(ids.list)).items.map(({ name }) => name);
    dragRow(["Home", "Dishes", "Laundry", "No tag", "Lawn", "Windows"], "Windows", "Lawn");
    await expect.poll(names).toEqual(["Dishes", "Windows", "Lawn", "Laundry"]);
  });

  test("on Manual, a row dragged past a tag's heading stops at the edge of its own tag", async () => {
    const ids = { list: "" };
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [
          {
            name: "Chores",
            kind: "simple",
            items: [
              { name: "Dishes" },
              { name: "Lawn" },
              { name: "Laundry" },
              { name: "Windows" },
              { name: "Roof" },
            ],
          },
        ],
        before: async (local) => {
          const [list] = await local.listLists();
          ids.list = list?.id ?? "";
          const home = crypto.randomUUID();
          await local.createTag(ids.list, { id: home, name: "Home" });
          const [dishes, , laundry] = (await local.getList(ids.list)).items;
          await local.bulkItems(ids.list, {
            action: "tag",
            itemIds: [dishes?.id ?? "", laundry?.id ?? ""],
            tagId: home,
          });
        },
      },
    );
    await expect.element(page.getByRole("button", { name: "Move Roof" })).toBeVisible();
    const names = async () => (await client.getList(ids.list)).items.map(({ name }) => name);
    dragRow(["Home", "Dishes", "Laundry", "No tag", "Lawn", "Windows", "Roof"], "Roof", "No tag");
    await expect.poll(names).toEqual(["Dishes", "Roof", "Lawn", "Laundry", "Windows"]);
    const afterRoof = ["Home", "Dishes", "Laundry", "No tag", "Roof", "Lawn", "Windows"];
    dragRow(afterRoof, "Roof", "Dishes");
    await expect.poll(names).toEqual(["Dishes", "Roof", "Lawn", "Laundry", "Windows"]);
    dragRow(afterRoof, "Dishes", "Windows");
    await expect.poll(names).toEqual(["Laundry", "Dishes", "Roof", "Lawn", "Windows"]);
  });

  test("ITM-6: swiping a row deletes it at once, and Undo puts it back as it was", async () => {
    const ids = { list: "" };
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [
          {
            name: "Chores",
            kind: "multi",
            items: [
              { name: "Dishes" },
              { name: "Lawn", kind: "stepper", count: 3, done: true, notes: "Front only" },
              { name: "Roof" },
            ],
          },
        ],
        before: async (local) => {
          const [list] = await local.listLists();
          ids.list = list?.id ?? "";
        },
      },
    );
    const items = async () => (await client.getList(ids.list)).items;
    const names = async () => (await items()).map(({ name }) => name);
    const [, lawn] = await items();
    await page.getByRole("button", { name: "Delete", exact: true }).nth(1).click();
    await expect.poll(names).toEqual(["Dishes", "Roof"]);
    await expect.element(page.getByText("Item deleted")).toBeVisible();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(names).toEqual(["Dishes", "Lawn", "Roof"]);
    const { createdAt: _createdAt, updatedAt: _updatedAt, ...kept } = lawn!;
    expect((await items())[1]).toMatchObject(kept);
    await expect.element(page.getByText("Item deleted")).not.toBeInTheDocument();
  });

  test("keeps saying why a change failed when the person starts selecting", async () => {
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      lists: [{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }] }],
      before: async (local) => {
        local.updateItem = async () => {
          throw new TastikApiError(403, { error: "forbidden" });
        };
      },
    });
    const failure = page.getByText("Only the list owner can make this change.");
    await page.getByRole("checkbox", { name: "Dishes" }).click();
    await expect.element(failure).toBeVisible();
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("button", { name: "Select items" }).click();
    await expect.element(page.getByRole("checkbox", { name: "Select Dishes" })).toBeVisible();
    await expect.element(failure).toBeVisible();
  });

  test("says the files stay with the originals before duplicating a selection that has some", async () => {
    const ids = { list: "" };
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [
          { name: "Side project", kind: "simple", items: [{ name: "Landing" }, { name: "Logo" }] },
        ],
        before: async (local) => {
          const [list] = await local.listLists();
          ids.list = list?.id ?? "";
          const [landing] = (await local.getList(ids.list)).items;
          await local.addAttachment(ids.list, landing?.id ?? "", {
            id: local.newId(),
            name: "brief.txt",
            file: new Blob(["Hero copy"], { type: "text/plain" }),
          });
        },
      },
    );
    const names = async () => (await client.getList(ids.list)).items.map(({ name }) => name);
    const asking = page.getByRole("alertdialog", {
      name: "Duplicate the selected items without their files?",
    });
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("button", { name: "Select items" }).click();
    const logo = page.getByRole("checkbox", { name: "Select Logo" });
    await expect.element(logo).not.toBeChecked();
    expect(page.getByRole("button", { name: "Select Logo" }).query()).toBeNull();
    await logo.click();
    await expect.element(logo).toBeChecked();
    await page.getByRole("button", { name: "Duplicate" }).click();
    await expect.poll(names).toEqual(["Landing", "Logo", "Logo"]);
    expect(asking.query()).toBeNull();
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("button", { name: "Select items" }).click();
    await page.getByRole("checkbox", { name: "Select Landing" }).click();
    await page.getByRole("button", { name: "Duplicate" }).click();
    await expect.element(asking.getByText("Files stay with the original items.")).toBeVisible();
    await asking.getByRole("button", { name: "Cancel" }).click();
    expect(await names()).toEqual(["Landing", "Logo", "Logo"]);
    await page.getByRole("button", { name: "Duplicate" }).click();
    await asking.getByRole("button", { name: "Duplicate" }).click();
    await expect.poll(names).toEqual(["Landing", "Landing", "Logo", "Logo"]);
  });

  test("can retry a refused add without undoing a newer tick or replacing the next draft", async () => {
    const lists = [{ name: "Groceries", kind: "simple" as const, items: [{ name: "Eggs" }] }];
    const { client } = await show(<FirstList screen={(id) => <ListDetailScreen listId={id} />} />, {
      lists,
    });
    const listId = (await client.listLists())[0]!.id;
    const field = page.getByRole("textbox", { name: "Add an item" });
    const gate = Promise.withResolvers<never>();
    const tick = client.holdNext("updateItem");
    const original = client.createItem.bind(client);
    client.createItem = () => gate.promise;
    await field.fill("Rice");
    await page.getByRole("button", { name: "Add", exact: true }).click();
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

  test("adding the first and second items never blanks the list or replaces the add field", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      { lists: [{ name: "Groceries", kind: "simple" }] },
    );
    const field = page.getByRole("textbox", { name: "Add an item" });
    await expect.element(field).toBeVisible();
    const input = field.element();
    const shown = new Set<string>();
    const blinks: string[] = [];
    const watch = new MutationObserver(() => {
      const text = page.getByTestId("list").query()?.textContent ?? "";
      for (const name of ["Milk", "Eggs"]) {
        if (text.includes(name)) shown.add(name);
        else if (shown.has(name)) blinks.push(`${name} disappeared`);
      }
      if (!input.isConnected) blinks.push("the add field was replaced");
    });
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    for (const name of ["Milk", "Eggs"]) {
      const answer = client.holdNext("createItem");
      await field.fill(name);
      await page.getByRole("button", { name: "Add", exact: true }).click();
      await expect.element(page.getByText(name, { exact: true })).toBeVisible();
      answer();
      await expect
        .poll(async () => (await client.getList((await client.listLists())[0]!.id)).items.length)
        .toBe(name === "Milk" ? 1 : 2);
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    }
    watch.disconnect();
    expect(blinks).toEqual([]);
    expect(shown).toEqual(new Set(["Milk", "Eggs"]));
  });

  describe("an item added to a long list comes into view above the add field", () => {
    const rows = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        name: `Row ${String(index + 1).padStart(2, "0")}`,
      }));
    const list = () => page.getByTestId("list").element() as HTMLElement;
    const inView = (name: string) => {
      const row = page.getByText(name, { exact: true }).query();
      if (row === null) return false;
      const frame = list().getBoundingClientRect();
      const own = row.getBoundingClientRect();
      return own.top >= frame.top && own.bottom <= frame.bottom;
    };
    const addWithReturn = async (name: string) => {
      await page.getByRole("textbox", { name: "Add an item" }).click();
      await userEvent.keyboard(`${name}{Enter}`);
      await expect.element(page.getByText(name, { exact: true })).toBeInTheDocument();
    };
    const scrollToEnd = async () => {
      await expect.element(page.getByText("Row 40", { exact: true })).toBeInTheDocument();
      list().scrollTop = list().scrollHeight;
      await expect.poll(() => list().scrollTop).toBeGreaterThan(0);
    };

    test("on Manual, each item added at the end shows above the add field", async () => {
      await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
        lists: [{ name: "Groceries", kind: "simple", items: rows(40) }],
      });
      await scrollToEnd();
      await addWithReturn("Added one");
      await expect.poll(() => inView("Added one")).toBe(true);
      await addWithReturn("Added two");
      await expect.poll(() => inView("Added two")).toBe(true);
    });

    test("sorted by name in a list with tags, an item landing among the rows above comes into view", async () => {
      await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
        lists: [{ name: "Groceries", kind: "simple", items: rows(40) }],
        before: async (local) => {
          const [entry] = await local.listLists();
          const listId = entry?.id ?? "";
          await local.updateListPreferences(listId, { itemSort: { by: "name", ascending: true } });
          const tagId = crypto.randomUUID();
          await local.createTag(listId, { id: tagId, name: "Pantry" });
          const { items } = await local.getList(listId);
          await local.bulkItems(listId, {
            action: "tag",
            itemIds: items.slice(0, 20).map((item) => item.id),
            tagId,
          });
        },
      });
      await scrollToEnd();
      await addWithReturn("Aaa");
      await expect.poll(() => inView("Aaa")).toBe(true);
    });

    test("an item that lands among the rows already in view leaves the list where it is", async () => {
      await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
        lists: [{ name: "Groceries", kind: "simple", items: rows(40) }],
        before: async (local) => {
          const [entry] = await local.listLists();
          await local.updateListPreferences(entry?.id ?? "", {
            itemSort: { by: "name", ascending: true },
          });
        },
      });
      await scrollToEnd();
      const scrolled = list().scrollTop;
      await addWithReturn("Row 39b");
      await expect.poll(() => inView("Row 39b")).toBe(true);
      await new Promise(requestAnimationFrame);
      expect(list().scrollTop).toBe(scrolled);
    });
  });
});

function stageCount(stage: string) {
  const heading = page.getByText(stage, { exact: true }).element().parentElement;
  return heading?.textContent?.slice(stage.length);
}

function dragRow(rows: readonly string[], dragged: string, over: string) {
  const [list] = page.getByTestId("reorderable").elements();
  (list as unknown as { drag: (from: number, over: number) => void }).drag(
    rows.indexOf(dragged),
    rows.indexOf(over),
  );
}
