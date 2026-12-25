import { TastikApiError } from "@tastik/client";
import type { LocalTastikClient } from "@tastik/client/local";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { onlineManager } from "@tanstack/react-query";
import { describe, expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "./screen.tsx";

describe("a list on the phone", () => {
  const { show } = useTestScreen();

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

  test("a list that shows its total writes one only when an item has an amount", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      { lists: [{ name: "Weekend", kind: "multi", showTotal: true, items: [{ name: "Tent" }] }] },
    );
    await expect.element(page.getByText("Tent")).toBeVisible();
    await expect.element(page.getByText("Total")).not.toBeInTheDocument();
    const [list] = await client.listLists();
    await client.createItem(list!.id, {
      id: crypto.randomUUID(),
      name: "Refund",
      kind: "calculator",
      amount: 0,
    });
    const control = page.getByTestId("refresh-control").element();
    (control as unknown as { pull: () => void }).pull();
    await expect.element(page.getByText("Total")).toBeVisible();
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
    await checkbox.click();
    await expect.element(checkbox).not.toBeChecked();
  });

  test("says the files stay with the originals before duplicating a selection that has some", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [{ name: "Side project", kind: "simple", items: [{ name: "Landing" }] }],
        before: async (local) => {
          const listId = (await local.listLists())[0]!.id;
          const [landing] = (await local.getList(listId)).items;
          await local.addAttachment(listId, landing!.id, {
            id: local.newId(),
            name: "brief.txt",
            file: new Blob(["Hero copy"], { type: "text/plain" }),
          });
        },
      },
    );
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("button", { name: "Select items" }).click();
    await page.getByRole("checkbox", { name: "Select Landing" }).click();
    await page.getByRole("button", { name: "Duplicate" }).click();
    const asking = page.getByRole("alertdialog");
    await expect.element(asking.getByText("Files stay with the original items.")).toBeVisible();
    await asking.getByRole("button", { name: "Duplicate" }).click();
    await expect.poll(async () => (await client.listLists())[0]?.itemCount).toBe(2);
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

  test("in a long list sorted by name, an added item that lands above comes into view", async () => {
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      lists: [
        {
          name: "Groceries",
          kind: "simple",
          items: Array.from({ length: 40 }, (_, index) => ({ name: `Row ${index + 11}` })),
        },
      ],
      before: async (local) => {
        await local.updateListPreferences((await local.listLists())[0]!.id, {
          itemSort: { by: "name", ascending: true },
        });
      },
    });
    await expect.element(page.getByText("Row 50", { exact: true })).toBeInTheDocument();
    const list = page.getByTestId("list").element();
    list.scrollTop = list.scrollHeight;
    await page.getByRole("textbox", { name: "Add an item" }).click();
    await userEvent.keyboard("Kiwi{Enter}");
    const added = page.getByText("Kiwi", { exact: true });
    await expect.element(added).toBeInTheDocument();
    await expect
      .poll(() => added.element().getBoundingClientRect().top)
      .toBeGreaterThanOrEqual(list.getBoundingClientRect().top);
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
