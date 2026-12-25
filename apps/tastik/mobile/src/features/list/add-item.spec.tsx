import { routerNavigations, setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { TastikApiError, TastikContractError } from "@tastik/client";
import type { ListSeed } from "@tastik/client/local";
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
const limitReached = new TastikApiError(429, {
  error: "ai_limit_reached",
  resetsAt: "2027-01-01T00:00:00.000Z",
});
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

  test.each([
    ["en", "Add an item", "Milk, 6 eggs and 2 breads", "Add 3 items", ["Milk", "Eggs", "Breads"]],
    [
      "pt-BR",
      "Adicione um item",
      "Leite, 6 ovos e 2 pães",
      "Adicionar 3 itens",
      ["Leite", "Ovos", "Pães"],
    ],
  ] as const)(
    "several items in one go show up before they're added, with their quantities, in %s",
    async (locale, placeholder, typed, add, names) => {
      const { client } = await show(list, { locale, lists: [listOf("stepper")] });
      await field(placeholder).fill(typed);
      await expect.element(understood(`${names[0]}, 1`)).toBeVisible();
      await expect.element(understood(`${names[1]}, 6`)).toBeVisible();
      await expect.element(understood(`${names[2]}, 2`)).toBeVisible();
      expect(await itemNames(client)).toEqual([]);
      await button(add).click();
      await expect.poll(() => itemNames(client)).toEqual(names);
      expect(await items(client)).toMatchObject([{ count: 1 }, { count: 6 }, { count: 2 }]);
      await expect.element(field(placeholder)).toHaveValue("");
    },
  );

  test.each([
    ["pt-BR", "Adicione um item", "Almoço 45, Uber 2 x 23,50", "92,00", "Uber, 2 × 23,50"],
    ["en", "Add an item", "Lunch 45, Uber 2 x 23.50", "92", "Uber, 2 × 23.50"],
  ] as const)(
    "a list with prices reads them and shows their sum in %s",
    async (locale, placeholder, typed, sum, uber) => {
      const { client } = await show(list, { locale, lists: [listOf("calculator")] });
      await field(placeholder).fill(typed);
      await expect.element(page.getByText(sum, { exact: true })).toBeVisible();
      await expect.element(understood(uber)).toBeVisible();
      await page.getByRole("button", { name: / 2 / }).click();
      await expect
        .poll(() => items(client))
        .toMatchObject([{ amount: 45 }, { count: 2, amount: 23.5 }]);
    },
  );

  test("text that only looks like several items can be added as one", async () => {
    const { client } = await show(list, { lists: [listOf("simple")] });
    await field("Add an item").fill("paint, sand and varnish the door");
    await button("As one item").click();
    await button("Add").click();
    await expect.poll(() => itemNames(client)).toEqual(["paint, sand and varnish the door"]);
  });

  test("Undo takes back everything added together and returns the text", async () => {
    const { client } = await show(list, { lists: [groceries] });
    await field("Add an item").fill("milk, 6 eggs");
    await button("Add 2 items").click();
    await expect.element(page.getByText("2 items added")).toBeVisible();
    await button("Undo").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread"]);
    await expect.element(field("Add an item")).toHaveValue("milk, 6 eggs");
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
      .element(page.getByText("This item changed elsewhere. Review it and save again."))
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

  test("an answer lost on the way never offers to undo what someone else changed", async () => {
    const { client } = await show(list, {
      lists: [listOf("calculator")],
      before: async (local) => {
        const write = local.createItem.bind(local);
        let lost = true;
        local.createItem = async (...args) => {
          const item = await write(...args);
          if (lost) {
            lost = false;
            await local.updateItem(args[0], item.id, { amount: 19.99, version: item.version });
            throw new TypeError("Lost response");
          }
          return item;
        };
      },
    });
    await field("Add an item").fill("Coffee 5, milk 2");
    await button("Add 2 items").click();
    await expect
      .poll(() => items(client), { timeout: 5000 })
      .toMatchObject([
        { name: "Coffee", amount: 19.99 },
        { name: "Milk", amount: 2 },
      ]);
    expect(button("Undo").query()).toBeNull();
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

    test.each([
      ["en", "Add an item", "Add", "Added", "Details"],
      ["pt-BR", "Adicione um item", "Adicionar", "Adicionado", "Detalhes"],
    ] as const)(
      "Details after adding one item opens it, in %s",
      async (locale, placeholder, add, added, details) => {
        const { client } = await show(list, { locale, lists: [groceries] });
        await field(placeholder).fill("milk");
        await button(add).click();
        await expect.element(page.getByText(added, { exact: true })).toBeVisible();
        expect(routerNavigations()).toEqual([]);
        await button(details).click();
        expect(routerNavigations()).toEqual([await newestItemPage(client)]);
      },
    );

    test("the note with Details and Undo goes away by itself after a while", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      await show(list, { lists: [groceries] });
      await field("Add an item").fill("milk");
      await button("Add").click();
      await expect.element(button("Details")).toBeVisible();
      await vi.advanceTimersByTimeAsync(11_000);
      await expect.element(button("Details")).not.toBeInTheDocument();
      expect(button("Undo").query()).toBeNull();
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

    test("holding it with several items only adds them", async () => {
      const { client } = await show(list, { lists: [groceries] });
      await field("Add an item").fill("milk, 6 eggs");
      await hold("Add 2 items");
      await expect.element(page.getByText("2 items added")).toBeVisible();
      expect(await itemNames(client)).toEqual(["Bread", "Milk", "Eggs"]);
      expect(routerNavigations()).toEqual([]);
    });

    test("an item that didn't save opens nothing, not even once it's tried again", async () => {
      const { client } = await show(list, {
        lists: [groceries],
        before: async (local) =>
          local.failNext("createItem", new TastikApiError(409, { error: "item_limit_reached" })),
      });
      await field("Add an item").fill("milk");
      await hold("Add");
      await button("Try again").click();
      await expect.element(button("Details")).toBeVisible();
      expect(await itemNames(client)).toEqual(["Bread", "milk"]);
      expect(routerNavigations()).toEqual([]);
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
    await expect.poll(() => itemNames(client)).toHaveLength(50);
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

  test("the arrow on the left hides the keyboard and keeps the text", async () => {
    await show(list, { lists: [groceries] });
    const entry = field("Add an item");
    expect(button("Hide keyboard").query()).toBeNull();
    await entry.fill("milk");
    await expect.element(entry).toHaveFocus();
    await button("Hide keyboard").click();
    await expect.element(entry).not.toHaveFocus();
    await expect.element(entry).toHaveValue("milk");
  });

  describe("organizing with AI", () => {
    const messy = "I need milk a dozen eggs and some coffee 8.90";

    test("is offered only for text the phone can't split by itself", async () => {
      await show(list, { lists: [groceries] });
      await field("Add an item").fill("milk, 6 eggs, coffee 8.90");
      await expect.element(button("Add 3 items")).toBeVisible();
      expect(button("Organize").query()).toBeNull();
      await field("Add an item").fill(messy);
      await expect.element(button("Organize")).toBeVisible();
    });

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
          local.ai.answer({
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
        before: async (local) => local.ai.answer({ items: [draft({ name: "Milk and more" })] }),
      });
      const entry = field("Add an item");
      await entry.fill(messy);
      await button("Organize").click();
      await expect.element(entry).toHaveValue("Milk and more");
      await button("Back to what I wrote").click();
      await expect.element(entry).toHaveValue(messy);
      await expect.element(button("Organize")).toBeVisible();
    });

    test.each([
      [
        "en",
        "Add an item",
        "Organize",
        "AI features aren't available right now. You can add this as it is.",
      ],
      [
        "pt-BR",
        "Adicione um item",
        "Organizar",
        "Os recursos de IA não estão disponíveis agora. Você pode adicionar assim mesmo.",
      ],
    ] as const)(
      "says when AI isn't available and keeps the text ready to add in %s",
      async (locale, placeholder, organize, message) => {
        const { client } = await show(list, { locale, lists: [groceries] });
        const note = "wash the car and then call the school about the trip";
        await field(placeholder).fill(note);
        await button(organize).click();
        await expect.element(page.getByText(message)).toBeVisible();
        await expect.element(field(placeholder)).toHaveValue(note);
        await page.getByRole("button", { name: /^(Add|Adicionar)$/ }).click();
        await expect.poll(() => itemNames(client)).toEqual(["Bread", note]);
      },
    );

    test.each([
      [
        "en",
        "Add an item",
        "Organize",
        "You've reached this month's limit. It resets on January 1.",
      ],
      [
        "pt-BR",
        "Adicione um item",
        "Organizar",
        "Você chegou ao limite deste mês. Ele renova em 1 de janeiro.",
      ],
    ] as const)(
      "names the day the monthly limit resets in %s",
      async (locale, placeholder, organize, message) => {
        await show(list, {
          locale,
          lists: [groceries],
          before: async (local) => local.failNext("previewItems", limitReached),
        });
        await field(placeholder).fill(messy);
        await button(organize).click();
        await expect.element(page.getByText(message)).toBeVisible();
        await expect.element(field(placeholder)).toHaveValue(messy);
      },
    );

    test("leaves the text alone when the server can't organize it", async () => {
      await show(list, {
        lists: [groceries],
        before: async (local) =>
          local.failNext("previewItems", new TastikContractError(404, "Not found")),
      });
      await field("Add an item").fill(messy);
      await button("Organize").click();
      await expect.element(page.getByText("That didn't save. Try again.")).toBeVisible();
      await expect.element(field("Add an item")).toHaveValue(messy);
    });

    test("says when only the first 50 items came back", async () => {
      await show(list, {
        locale: "pt-BR",
        lists: [groceries],
        before: async (local) =>
          local.ai.answer({
            items: Array.from({ length: 51 }, (_, index) => draft({ name: `Coisa ${index + 1}` })),
          }),
      });
      await field("Adicione um item").fill("uma lista bem longa de coisas para comprar");
      await button("Organizar").click();
      await expect.element(page.getByText("Só os primeiros 50 itens estão aqui.")).toBeVisible();
      await expect.element(button("Adicionar 50 itens")).toBeVisible();
    });

    test("says when the text is over 4,000 characters and keeps it", async () => {
      await show(list, { lists: [groceries] });
      const long = "milk eggs and bread for us ".repeat(160);
      await field("Add an item").fill(long);
      await button("Organize").click();
      await expect
        .element(
          page.getByText(
            "You can write up to 4,000 characters at a time. Shorten the text or add it in parts.",
          ),
        )
        .toBeVisible();
      await expect.element(field("Add an item")).toHaveValue(long);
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
          local.ai.answer({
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
      await expect.element(page.getByText("Permita o microfone para ditar.")).toBeVisible();
      expect(speech.read()).toEqual([{ call: "listen", language: "pt-BR", locale: "pt-BR" }]);
    });

    test("has no mic where the phone can't recognize speech", async () => {
      await show(list, { lists: [groceries], speech: { supported: false } });
      await expect.element(field("Add an item")).toBeVisible();
      expect(button("Dictate").query()).toBeNull();
    });
  });
});
