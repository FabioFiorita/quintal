import type { ListSeed } from "@tastik/client/sandbox";
import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { TastikApiError } from "@tastik/client";
import type { SmartAddDraft } from "@tastik/contracts";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "./screen.tsx";

function draft(fields: Partial<SmartAddDraft> & Pick<SmartAddDraft, "name">): SmartAddDraft {
  return {
    kind: null,
    count: null,
    amount: null,
    stage: null,
    notes: null,
    url: null,
    tag: null,
    ...fields,
  };
}

const groceries: ListSeed = { name: "Groceries", kind: "multi", items: [{ name: "Bread" }] };
const list = <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />;

describe("quick add on the phone", () => {
  const { show } = useTestScreen();
  const field = (name: string) => page.getByRole("textbox", { name });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const understood = (label: string) => page.getByLabelText(label, { exact: true });

  type Client = {
    listLists(): Promise<{ id: string }[]>;
    getList(id: string): Promise<{ items: { name: string }[] }>;
  };
  async function items(client: Client) {
    const [summary] = await client.listLists();
    return (await client.getList(summary?.id ?? "")).items;
  }
  const itemNames = async (client: Client) => (await items(client)).map((item) => item.name);
  const listOf = (kind: ListSeed["kind"], name = "Market"): ListSeed => ({ name, kind });

  test("one item is added as it was typed, and the arrow shows only with something to add", async () => {
    const { client } = await show(list, { lists: [groceries] });
    expect(button("Add").query()).toBeNull();
    await field("Add an item").fill("milk");
    await button("Add").click();
    await expect.element(field("Add an item")).toHaveValue("");
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "milk"]);
  });

  test("several items in one go show up before they're added, with their quantities", async () => {
    const { client } = await show(list, { locale: "en", lists: [listOf("stepper")] });
    await field("Add an item").fill("Milk, 6 eggs and 2 breads");
    await expect.element(understood(`${["Milk", "Eggs", "Breads"][0]}, 1`)).toBeVisible();
    await expect.element(understood(`${["Milk", "Eggs", "Breads"][1]}, 6`)).toBeVisible();
    await expect.element(understood(`${["Milk", "Eggs", "Breads"][2]}, 2`)).toBeVisible();
    expect(await itemNames(client)).toEqual([]);
    await button("Add 3 items").click();
    await expect.poll(() => itemNames(client)).toEqual(["Milk", "Eggs", "Breads"]);
    expect(await items(client)).toMatchObject([{ count: 1 }, { count: 6 }, { count: 2 }]);
    await expect.element(field("Add an item")).toHaveValue("");
  });

  test("text that only looks like several items can be added as one", async () => {
    const { client } = await show(list, { lists: [listOf("simple")] });
    await field("Add an item").fill("paint, sand and varnish the door");
    await button("As one item").click();
    await button("Add").click();
    await expect.poll(() => itemNames(client)).toEqual(["paint, sand and varnish the door"]);
  });

  test("Undo keeps a quantity changed since, and the next item being typed", async () => {
    const { client } = await show(list, { lists: [listOf("stepper")] });
    const entry = field("Add an item");
    await entry.fill("Milk");
    await button("Add").click();
    await expect.element(button("Undo")).toBeVisible();
    const [summary] = await client.listLists();
    const [milk] = (await client.getList(summary!.id)).items;
    await client.updateItem(summary!.id, milk!.id, { count: 3 });
    await entry.fill("Tea");
    await button("Undo").click();
    await expect
      .element(page.getByText("This item changed on another device. Review it and save again."))
      .toBeVisible();
    expect(await items(client)).toMatchObject([{ name: "Milk", count: 3 }]);
    await expect.element(entry).toHaveValue("Tea");
  });

  test("an item that didn't save stays with Try again while the others and the next text go on", async () => {
    const { client } = await show(list, {
      locale: "pt-BR",
      lists: [listOf("calculator")],
      before: async (local) =>
        local.failNext("createItem", new TastikApiError(409, { error: "item_limit_reached" })),
    });
    const entry = field("Adicione um item");
    await entry.fill("Café 19,99, pão 8");
    await button("Adicionar 2 itens").click();
    await expect.element(button("Tentar de novo")).toBeVisible();
    await expect.poll(() => itemNames(client)).toEqual(["Pão"]);
    await entry.fill("Leite");
    await button("Tentar de novo").click();
    await expect.poll(() => itemNames(client)).toEqual(["Pão", "Café"]);
    expect((await items(client)).at(-1)).toMatchObject({ amount: 19.99 });
    await expect.element(entry).toHaveValue("Leite");
  });

  describe("reaching an item's other fields", () => {
    afterEach(() => {
      vi.useRealTimers();
      onlineManager.setOnline(true);
    });

    const hold = (name: string) => button(name).click({ button: "right" });
    async function newestItemPage(client: Parameters<typeof items>[0]) {
      const [summary] = await client.listLists();
      const newest = (await client.getList(summary!.id)).items.at(-1) as { id?: string };
      return `/lists/${summary!.id}/items/${newest.id}`;
    }

    test("Details after adding one item opens it", async () => {
      const { client } = await show(list, { locale: "en", lists: [groceries] });
      await field("Add an item").fill("milk");
      await button("Add").click();
      await expect.element(page.getByText("Added", { exact: true })).toBeVisible();
      expect(routerNavigations()).toEqual([]);
      await button("Details").click();
      expect(routerNavigations()).toEqual([await newestItemPage(client)]);
    });

    test("holding the send button adds the item and opens it", async () => {
      const { client } = await show(list, { lists: [groceries] });
      await field("Add an item").fill("milk");
      await hold("Add");
      await expect.poll(() => routerNavigations()).toHaveLength(1);
      expect(await itemNames(client)).toEqual(["Bread", "milk"]);
      expect(routerNavigations()).toEqual([await newestItemPage(client)]);
      await expect.element(field("Add an item")).toHaveValue("");
    });

    test("an item waiting for the connection opens nothing when it's back", async () => {
      const { client } = await show(list, { lists: [groceries] });
      await field("Add an item").fill("milk");
      onlineManager.setOnline(false);
      await hold("Add");
      await expect.element(field("Add an item")).toHaveValue("");
      onlineManager.setOnline(true);
      await expect.element(button("Details")).toBeVisible();
      expect(await itemNames(client)).toEqual(["Bread", "milk"]);
      expect(routerNavigations()).toEqual([]);
    });

    test.each([
      ["started typing the next one", () => field("Add an item").fill("tea")],
      ["moved to another screen", async () => setRouterHistory({ focused: false })],
    ])("a slow save doesn't interrupt someone who %s", async (_name, moveOn) => {
      const saving = Promise.withResolvers<void>();
      const { client } = await show(list, {
        lists: [groceries],
        before: async (local) => {
          const write = local.createItem.bind(local);
          local.createItem = async (...args) => {
            await saving.promise;
            return write(...args);
          };
        },
      });
      await field("Add an item").fill("milk");
      await hold("Add");
      await moveOn();
      saving.resolve();
      await expect.element(button("Details")).toBeVisible();
      expect(await itemNames(client)).toEqual(["Bread", "milk"]);
      expect(routerNavigations()).toEqual([]);
    });
  });

  test("Undo leaves the next item being typed alone", async () => {
    const { client } = await show(list, { lists: [groceries] });
    const entry = field("Add an item");
    await entry.fill("milk");
    await button("Add").click();
    await expect.element(button("Undo")).toBeVisible();
    await entry.fill("tea");
    await button("Undo").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread"]);
    await expect.element(entry).toHaveValue("tea");
  });

  test("an item added while the list shows one tag gets that tag", async () => {
    const { client } = await show(list, {
      lists: [groceries],
      before: async (local) => {
        const listId = (await local.listLists())[0]!.id;
        const [bread] = (await local.getList(listId)).items;
        const tag = { id: crypto.randomUUID(), name: "Pantry" };
        await local.createTag(listId, tag);
        await local.bulkItems(listId, { action: "tag", itemIds: [bread!.id], tagId: tag.id });
      },
    });
    await button("Pantry").click();
    await field("Add an item").fill("rice");
    await button("Add").click();
    await expect.element(page.getByText("rice", { exact: true })).toBeVisible();
    const [summary] = await client.listLists();
    const { items: all, tags } = await client.getList(summary!.id);
    expect(all.map(({ tagId }) => tagId)).toEqual([tags[0]!.id, tags[0]!.id]);
  });

  test("a long pasted list goes in fifty at a time and the rest stays in the field", async () => {
    const { client } = await show(list, { lists: [listOf("simple")] });
    await field("Add an item").fill(
      Array.from({ length: 53 }, (_, index) => `Thing ${index + 1}`).join(", "),
    );
    await button("Add 53 items").click();
    await expect.element(field("Add an item")).toHaveValue("Thing 51, Thing 52, Thing 53");
    await expect.element(page.getByText("50 items added")).toBeVisible();
    expect(await itemNames(client)).toHaveLength(50);
  });

  test("WGT-1: the widget's plus opens the list ready to type, once", async () => {
    const onAdding = vi.fn<() => void>();
    await show(
      <FirstList
        screen={(listId) => <ListDetailScreen listId={listId} adding onAdding={onAdding} />}
      />,
      { lists: [groceries] },
    );
    await expect.element(field("Add an item")).toHaveFocus();
    expect(onAdding).toHaveBeenCalledTimes(1);
  });

  describe("organizing with AI", () => {
    const messy = "I need milk a dozen eggs and some coffee 8.90";

    test("is offered for several items in a list with tags, so each can get its tag", async () => {
      await show(list, {
        lists: [groceries],
        before: async (local) => {
          const [summary] = await local.listLists();
          await local.createTag(summary!.id, { id: crypto.randomUUID(), name: "Dairy" });
        },
      });
      await field("Add an item").fill("milk, cheese");
      await expect.element(button("Organize")).toBeVisible();
    });

    test("rewrites the text, shows each item and adds nothing until the arrow", async () => {
      const { client } = await show(list, {
        lists: [groceries],
        before: async (local) =>
          await local.ai.answer({
            items: [
              draft({ name: "Milk", notes: "For the weekend" }),
              draft({ name: "Eggs", count: 12 }),
              draft({ name: "Coffee", amount: 8.9 }),
            ],
          }),
      });
      const entry = field("Add an item");
      await entry.fill(messy);
      await button("Organize").click();
      await expect.element(entry).toHaveValue("Milk, 12 Eggs, Coffee 8.90");
      await expect.element(understood("Milk, For the weekend")).toBeVisible();
      expect(await itemNames(client)).toEqual(["Bread"]);
      await entry.fill("Milk, 6 Eggs, Coffee 8.90");
      await button("Add 3 items").click();
      await expect
        .poll(() => items(client))
        .toMatchObject([
          { name: "Bread" },
          { name: "Milk", kind: "simple", notes: "For the weekend" },
          { name: "Eggs", kind: "stepper", count: 6 },
          { name: "Coffee", kind: "calculator", amount: 8.9 },
        ]);
    });

    test("can go back to the person's own words", async () => {
      await show(list, {
        lists: [groceries],
        before: async (local) =>
          await local.ai.answer({ items: [draft({ name: "Milk and more" })] }),
      });
      const entry = field("Add an item");
      await entry.fill(messy);
      await button("Organize").click();
      await expect.element(entry).toHaveValue("Milk and more");
      await button("Back to what I wrote").click();
      await expect.element(entry).toHaveValue(messy);
      await expect.element(button("Organize")).toBeVisible();
    });

    test("says when AI isn't available and keeps the text ready to add", async () => {
      const { client } = await show(list, { locale: "en", lists: [groceries] });
      const note = "wash the car and then call the school about the trip";
      await field("Add an item").fill(note);
      await button("Organize").click();
      await expect
        .element(
          page.getByText("AI features aren't available right now. You can add this as it is."),
        )
        .toBeVisible();
      await expect.element(field("Add an item")).toHaveValue(note);
      await page.getByRole("button", { name: /^(Add|Adicionar)$/ }).click();
      await expect.poll(() => itemNames(client)).toEqual(["Bread", note]);
    });
  });

  describe("speaking", () => {
    test("fills the field with what was said, ready to add", async () => {
      const { client, speech } = await show(list, {
        lists: [groceries],
        speech: { reply: { transcript: "oat milk" } },
      });
      await button("Dictate").click();
      await expect.element(field("Add an item")).toHaveValue("oat milk");
      expect(speech.read()).toEqual([{ call: "listen", language: "en", locale: "en-US" }]);
      await button("Add").click();
      await expect.poll(() => itemNames(client)).toEqual(["Bread", "oat milk"]);
    });

    test.each([
      ["organizes a messy sentence by itself once AI was allowed", true, "Milk, 12 Eggs"],
      ["waits for a tap when AI was never allowed", false, "I need milk twelve eggs please"],
    ])("%s", async (_name, consented, value) => {
      await show(list, {
        lists: [groceries],
        aiChoice: { enabled: true, consented },
        speech: { reply: { transcript: "I need milk twelve eggs please" } },
        before: async (local) =>
          await local.ai.answer({
            items: [draft({ name: "Milk" }), draft({ name: "Eggs", count: 12 })],
          }),
      });
      await button("Dictate").click();
      await expect.element(field("Add an item")).toHaveValue(value);
      await expect.element(button(consented ? "Back to what I wrote" : "Organize")).toBeVisible();
      expect(page.getByRole("alertdialog").elements()).toHaveLength(0);
    });

    test("shows it is listening, and a second tap stops it", async () => {
      const { speech } = await show(list, { lists: [groceries] });
      await button("Dictate").click();
      await expect.element(button("Stop dictating")).toHaveAttribute("aria-selected", "true");
      await expect.element(field("Add an item")).toHaveAttribute("placeholder", "Listening…");
      await button("Stop dictating").click();
      await expect.element(button("Dictate")).toHaveAttribute("aria-selected", "false");
      expect(speech.read()).toEqual([
        { call: "listen", language: "en", locale: "en-US" },
        { call: "stop" },
      ]);
    });

    test("says in Portuguese when the microphone isn't allowed", async () => {
      const { speech } = await show(list, {
        locale: "pt-BR",
        lists: [groceries],
        speech: { reply: { error: "permission_denied" } },
      });
      await button("Ditar").click();
      await expect
        .element(
          page.getByText("O Tastik não pode usar o microfone. Permita nos ajustes ou digite."),
        )
        .toBeVisible();
      expect(speech.read()).toEqual([{ call: "listen", language: "pt-BR", locale: "pt-BR" }]);
    });
  });
});
