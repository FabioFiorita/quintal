import { setKeyboardVisible } from "@quintal/mobile-testing/react-native-keyboard-controller";
import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { TastikApiError, TastikContractError } from "@tastik/client";
import type { ListSeed } from "@tastik/client/local";
import type { SmartAddDraft } from "@tastik/contracts";
import { beforeEach, describe, expect, test, vi } from "vitest";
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

const noteOf = (length: number) => "milk, eggs, ".repeat(400).slice(0, length);

describe("quick add on the phone", () => {
  const { show } = useTestScreen();
  const field = (name: string) => page.getByRole("textbox", { name });
  const button = (name: string) => page.getByRole("button", { name, exact: true });

  beforeEach(() => forgetRouterNavigations());

  async function itemNames(client: {
    listLists(): Promise<{ id: string }[]>;
    getList(id: string): Promise<{ items: { name: string }[] }>;
  }) {
    const [summary] = await client.listLists();
    return (await client.getList(summary?.id ?? "")).items.map((item) => item.name);
  }

  test("the arrow adds the typed name as one plain item without organizing it", async () => {
    const { client } = await show(list, { lists: [groceries] });
    await expect.element(button("Add")).toHaveAttribute("aria-disabled", "true");
    expect(button("Organize").query()).toBeNull();
    await field("Add an item").fill("milk, eggs");
    await button("Add as written").click();
    await expect.element(field("Add an item")).toHaveValue("");
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "milk, eggs"]);
  });

  test("review is explicit and cancellable, corrections save once and Undo leaves other rows", async () => {
    const answer = { items: [draft({ name: "Milk" }), draft({ name: "Eggs", count: 6 })] };
    const { client } = await show(list, {
      lists: [groceries],
      before: async (local) => local.ai.answer(answer, answer),
    });
    const entry = field("Add an item");
    await entry.fill("milk, eggs");
    await button("Organize").click();
    await expect.element(field("Quantity 2")).toHaveValue("6");
    expect(await itemNames(client)).toEqual(["Bread"]);
    await button("Close").last().click();
    await expect.element(entry).toHaveValue("milk, eggs");
    await button("Organize").click();
    await field("Quantity 2").fill("8");
    await field("Item 2").fill("Eggs XL");
    await button("Save").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "Milk", "Eggs XL"]);
    await button("Undo").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread"]);
    await expect.element(entry).toHaveValue("milk, eggs");
    await button("Add as written").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "milk, eggs"]);
  });

  test("a partial save resumes with corrections and never repeats a saved item", async () => {
    const { client } = await show(list, {
      lists: [groceries],
      before: async (local) => {
        local.ai.answer({ items: [draft({ name: "Milk" }), draft({ name: "Eggs", count: 6 })] });
        const create = local.createItem.bind(local);
        let reject = true;
        local.createItem = async (id, item, onInsert) => {
          if (item.name === "Large eggs" && reject) {
            reject = false;
            throw new TastikApiError(409, { error: "item_limit_reached" });
          }
          return create(id, item, onInsert);
        };
      },
    });
    await field("Add an item").fill("milk, eggs");
    await button("Organize").click();
    await field("Item 2").fill("Large eggs");
    await button("Save").click();
    await expect.element(button("Try again")).toBeVisible();
    await button("Close").last().click();
    expect(await itemNames(client)).toEqual(["Bread", "Milk"]);
    await page.getByText("Calculator", { exact: true }).click();
    await field("Add an item").fill("milk, eggs");
    await field("Amount").fill("12.50");
    await button("Resume review").click();
    await expect.element(field("Item 2")).toHaveValue("Large eggs");
    await button("Try again").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "Milk", "Large eggs"]);
    await expect.element(field("Add an item")).toHaveValue("milk, eggs");
    await button("Undo").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread"]);
    await expect.element(field("Add an item")).toHaveValue("milk, eggs");
    await expect.element(field("Amount")).toHaveValue("12.50");
  });

  test("typing through expansion and clearing a long note keeps focus", async () => {
    await show(list, { lists: [groceries] });
    const entry = field("Add an item");
    await entry.click();
    await entry.fill("milk and eggs");
    await expect.element(entry).toHaveFocus();
    await entry.fill("");
    await expect.element(entry).toHaveFocus();
  });

  for (const [locale, placeholder, mic, details, done, organize, literal] of [
    ["en", "Add an item", "Dictate", "New item", "Done", "Organize", "Add as written"],
    [
      "pt-BR",
      "Adicione um item",
      "Ditar",
      "Novo item",
      "Concluir",
      "Organizar",
      "Adicionar como está",
    ],
  ] as const) {
    test(`expanded note keeps focus and groups editing before submission in ${locale}`, async () => {
      setKeyboardVisible(true);
      try {
        await show(list, { locale, lists: [groceries], speech: { reply: { transcript: "Sal" } } });
        const entry = field(placeholder);
        await entry.fill("Pera");
        expect(page.getByText(organize, { exact: true }).query()).not.toBeNull();
        expect(button(done).query()).toBeNull();
        const input = entry.element();
        await entry.fill("Pera, sal");
        expect(entry.element()).toBe(input);
        expect(input).toHaveFocus();
        expect(button(done).query()).toBeNull();
        const labels = [mic, details, organize, literal];
        expect(
          page
            .getByRole("button")
            .elements()
            .map((el) => el.getAttribute("aria-label"))
            .filter((name) => labels.some((label) => label === name)),
        ).toEqual(labels);
        input.blur();
        expect(input).not.toHaveFocus();
        await expect.element(entry).toHaveValue("Pera, sal");
      } finally {
        setKeyboardVisible(false);
      }
    });
  }

  test("Undo keeps a subsequently stepped quantity and the next draft", async () => {
    const { client } = await show(list, {
      lists: [{ name: "Groceries", kind: "stepper", items: [{ name: "Bread" }] }],
    });
    const entry = field("Add an item");
    await entry.fill("Milk");
    await button("Add").click();
    await expect.element(button("Undo")).toBeVisible();
    const [summary] = await client.listLists();
    const milk = (await client.getList(summary!.id)).items.find((row) => row.name === "Milk")!;
    await client.updateItem(summary!.id, milk.id, { count: 3 });
    await entry.fill("Tea");
    await button("Undo").click();
    await expect
      .element(page.getByText("This item changed elsewhere. Review it and save again.").first())
      .toBeVisible();
    expect(
      page.getByText("This item changed elsewhere. Review it and save again.").elements(),
    ).toHaveLength(1);
    expect((await client.getList(summary!.id)).items).toMatchObject([
      { name: "Bread" },
      { name: "Milk", count: 3 },
    ]);
    await expect.element(entry).toHaveValue("Tea");
  });

  test("an older server without preview leaves literal entry available", async () => {
    const { client } = await show(list, {
      lists: [groceries],
      before: async (local) =>
        local.failNext("previewItems", new TastikContractError(404, "Not found")),
    });
    const entry = field("Add an item");
    await entry.fill("Bread, milk");
    await button("Organize").click();
    await expect.element(page.getByText("That didn't save. Try again.")).toBeVisible();
    await expect.element(entry).toHaveValue("Bread, milk");
    expect(await itemNames(client)).toEqual(["Bread"]);
    await button("Add as written").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "Bread, milk"]);
  });

  test.each([
    ["pt-BR", "Adicione um item", "Valor", "19,99", "Organizar", "Adicionar", "Tentar de novo"],
    ["en", "Add an item", "Amount", "19.99", "Organize", "Add", "Try again"],
  ] as const)(
    "an explicit amount stays with the literal item through retry in %s",
    async (locale, placeholder, amount, price, organize, add, retry) => {
      const { client } = await show(list, {
        locale,
        lists: [{ name: "Market", kind: "calculator" }],
        before: async (local) =>
          local.failNext("createItem", new TastikApiError(409, { error: "item_limit_reached" })),
      });
      const entry = field(placeholder);
      await entry.fill("Café");
      await field(amount).fill(price);
      expect(button(organize).query()).toBeNull();
      await button(add).click();
      await expect.element(button(retry)).toBeVisible();
      await expect.element(field(amount)).toHaveValue("");
      await entry.fill("Leite");
      await button(retry).click();
      await expect.poll(() => itemNames(client)).toEqual(["Café"]);
      await expect.element(entry).toHaveValue("Leite");
      await button(add).click();
      await expect.poll(() => itemNames(client)).toEqual(["Café", "Leite"]);
      const [summary] = await client.listLists();
      expect((await client.getList(summary!.id)).items).toMatchObject([
        { name: "Café", amount: 19.99 },
        { name: "Leite", amount: 0 },
      ]);
    },
  );

  test.each([
    ["pt-BR", "Adicione um item", "Valor", "19,99", "Adicionar", "Desfazer", 19.99],
    ["en", "Add an item", "Amount", "24.90", "Add", "Undo", 24.9],
    ["pt-BR", "Adicione um item", "Valor", "-12,30", "Adicionar", "Desfazer", -12.3],
  ] as const)(
    "Undo restores the literal price for a corrected name in %s (%s, %s, %s)",
    async (locale, placeholder, amount, price, add, undo, expected) => {
      const { client } = await show(list, {
        locale,
        lists: [{ name: "Market", kind: "calculator" }],
      });
      const entry = field(placeholder);
      await entry.fill("Café");
      await field(amount).fill(price);
      await button(add).click();
      await button(undo).click();
      await expect.element(entry).toHaveValue("Café");
      await entry.fill("Café especial");
      await button(add).click();
      await expect.element(field(amount)).toHaveValue("");
      await entry.fill("Leite");
      await button(add).click();
      await expect.poll(() => itemNames(client)).toEqual(["Café especial", "Leite"]);
      const [summary] = await client.listLists();
      expect((await client.getList(summary!.id)).items).toMatchObject([
        { name: "Café especial", amount: expected },
        { name: "Leite", amount: 0 },
      ]);
    },
  );

  test.each([
    ["pt-BR", "Adicione um item", "Valor", "Adicionar como está", "Desfazer", "Organizar", "0,00"],
    ["en", "Add an item", "Amount", "Add as written", "Undo", "Organize", "0"],
  ] as const)(
    "Undo distinguishes a manual zero from a blank calculator amount in %s",
    async (locale, placeholder, amount, add, undo, organize, zero) => {
      await show(list, { locale, lists: [{ name: "Market", kind: "calculator" }] });
      const entry = field(placeholder);
      await entry.fill("Café e leite");
      await field(amount).fill("0");
      await button(add).click();
      await button(undo).click();
      await expect.element(field(amount)).toHaveValue(zero);
      expect(button(organize).query()).toBeNull();

      await field(amount).fill("");
      await button(add).click();
      await button(undo).click();
      await expect.element(entry).toHaveValue("Café e leite");
      await expect.element(field(amount)).toHaveValue("");
      await expect.element(button(organize)).toBeVisible();
    },
  );

  test("Undo leaves a newer priced draft intact", async () => {
    const { client } = await show(list, {
      locale: "pt-BR",
      lists: [{ name: "Market", kind: "calculator" }],
    });
    const entry = field("Adicione um item");
    await entry.fill("Café");
    await field("Valor").fill("19,99");
    await button("Adicionar").click();
    await entry.fill("Leite");
    await field("Valor").fill("2,50");
    await button("Desfazer").click();
    await expect.poll(() => itemNames(client)).toEqual([]);
    await expect.element(entry).toHaveValue("Leite");
    await expect.element(field("Valor")).toHaveValue("2,50");
  });

  test("a price corrected in review belongs only to the reviewed item", async () => {
    const answer = { items: [draft({ name: "Café", amount: 18 })] };
    const { client } = await show(list, {
      locale: "pt-BR",
      lists: [{ name: "Mercado", kind: "calculator" }],
      before: async (local) => local.ai.answer(answer, answer),
    });
    const entry = field("Adicione um item");
    await entry.fill("Café");
    await button("Organizar").click();
    await expect.element(field("Valor 1")).toHaveValue("18,00");
    await field("Valor 1").fill("19,99");
    await button("Fechar").last().click();
    await expect.element(entry).toHaveValue("Café");
    await expect.element(field("Valor")).toHaveValue("");
    expect(await itemNames(client)).toEqual([]);
    await button("Organizar").click();
    await field("Valor 1").fill("19,99");
    await button("Salvar").click();
    await expect.element(entry).toHaveValue("");
    await entry.fill("Leite");
    await button("Adicionar").click();
    await expect.poll(() => itemNames(client)).toEqual(["Café", "Leite"]);
    const [summary] = await client.listLists();
    expect((await client.getList(summary!.id)).items).toMatchObject([
      { name: "Café", amount: 19.99 },
      { name: "Leite", amount: 0 },
    ]);
  });

  test("a mixed list keeps the hidden price on cancel and consumes it with its note", async () => {
    const answer = { items: [draft({ name: "Café", kind: "simple" })] };
    const { client } = await show(list, {
      locale: "pt-BR",
      lists: [groceries],
      before: async (local) => local.ai.answer(answer, answer),
    });
    const choose = (name: string) => page.getByText(name, { exact: true }).click();
    const entry = field("Adicione um item");
    await choose("Calculadora");
    await entry.fill("Café");
    await field("Valor").fill("19,99");
    await choose("Simples");
    await button("Organizar").click();
    await button("Fechar").last().click();
    await choose("Calculadora");
    await expect.element(field("Valor")).toHaveValue("19,99");
    await choose("Simples");
    await button("Organizar").click();
    await button("Salvar").click();
    await expect.element(entry).toHaveValue("");
    await entry.fill("Leite");
    await choose("Calculadora");
    await expect.element(field("Valor")).toHaveValue("");
    await button("Adicionar").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "Café", "Leite"]);
    const [summary] = await client.listLists();
    expect((await client.getList(summary!.id)).items.at(-1)).toMatchObject({
      name: "Leite",
      amount: 0,
    });
  });

  test("a replay in review preserves the other writer's price and suppresses batch Undo", async () => {
    const { client } = await show(list, {
      lists: [{ name: "Market", kind: "calculator" }],
      before: async (local) => {
        local.ai.answer({
          items: [draft({ name: "Coffee", amount: 5 }), draft({ name: "Milk", amount: 2 })],
        });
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
    const entry = field("Add an item");
    await entry.fill("Coffee and Milk");
    await button("Organize").click();
    await button("Save").click();
    await expect.element(entry).toHaveValue("");
    expect(button("Undo").query()).toBeNull();
    const [summary] = await client.listLists();
    expect((await client.getList(summary!.id)).items).toMatchObject([
      { name: "Coffee", amount: 19.99 },
      { name: "Milk", amount: 2 },
    ]);
  });

  test("Expand opens the full item form with what was typed", async () => {
    const { client } = await show(list, { lists: [groceries] });
    await field("Add an item").fill("Olive oil");
    await button("New item").click();
    const [summary] = await client.listLists();
    expect(routerNavigations()).toEqual([
      {
        pathname: "/lists/[listId]/new-item",
        params: { listId: summary?.id, name: "Olive oil" },
      },
    ]);
    await expect.element(field("Add an item")).toHaveValue("");
  });

  test("Smart Add turns a messy note into typed items with their values", async () => {
    const { client } = await show(list, {
      lists: [groceries],
      before: async (local) =>
        local.ai.answer({
          items: [
            draft({ name: "Milk" }),
            draft({ name: "Eggs", count: 12 }),
            draft({ name: "Coffee", kind: "calculator", amount: 8.9 }),
          ],
        }),
    });
    await field("Add an item").fill("milk, a dozen eggs, coffee 8.90");
    await button("Organize").click();
    await button("Save").click();
    await expect.element(page.getByText("Coffee", { exact: true })).toBeVisible();
    await expect.element(field("Add an item")).toHaveValue("");
    const [summary] = await client.listLists();
    expect((await client.getList(summary?.id ?? "")).items).toEqual([
      expect.objectContaining({ name: "Bread" }),
      expect.objectContaining({ name: "Milk", kind: "simple" }),
      expect.objectContaining({ name: "Eggs", kind: "stepper", count: 12 }),
      expect.objectContaining({ name: "Coffee", kind: "calculator", amount: 8.9 }),
    ]);
  });

  test("Smart Add says AI features aren't available when the model fails, and keeps the note as one plain item", async () => {
    await show(list, { lists: [groceries] });
    await field("Add an item").fill("paint the fence");
    await button("Organize").click();
    await expect
      .element(
        page.getByText(
          "AI features aren't available right now. Your text became one item. Edit it, or add items one by one.",
        ),
      )
      .toBeVisible();
    await button("Save").click();
    await expect.element(page.getByText("paint the fence", { exact: true })).toBeVisible();
    await expect.element(field("Add an item")).toHaveValue("");
  });

  test("Smart Add takes a note of 4,000 characters", async () => {
    const { client } = await show(list, {
      lists: [groceries],
      before: async (local) => local.ai.answer({ items: [draft({ name: "Milk" })] }),
    });
    await field("Add an item").fill(noteOf(4_000));
    await button("Organize").click();
    await button("Save").click();
    await expect.element(page.getByText("Milk", { exact: true })).toBeVisible();
    await expect.element(field("Add an item")).toHaveValue("");
    expect(await itemNames(client)).toEqual(["Bread", "Milk"]);
  });

  test("Smart Add says in Portuguese when only the first 50 items can be reviewed", async () => {
    const { client } = await show(list, {
      locale: "pt-BR",
      lists: [groceries],
      before: async (local) =>
        local.ai.answer({
          items: Array.from({ length: 51 }, (_, index) => draft({ name: `Coisa ${index + 1}` })),
        }),
    });
    await field("Adicione um item").fill("uma lista bem longa");
    await button("Organizar").click();
    await expect.element(page.getByText("Confira os primeiros 50 itens.")).toBeVisible();
    expect(await itemNames(client)).toEqual(["Bread"]);
  });

  test("Smart Add says when a note is over its 4,000 characters, keeps it, and adds nothing", async () => {
    const { client } = await show(list, { lists: [groceries] });
    const long = noteOf(4_001);
    await field("Add an item").fill(long);
    await button("Organize").click();
    await expect
      .element(
        page.getByText(
          "Smart Add takes up to 4,000 characters at a time. Shorten the text or add it in parts.",
        ),
      )
      .toBeVisible();
    await expect.element(field("Add an item")).toHaveValue(long);
    expect(await itemNames(client)).toEqual(["Bread"]);
  });

  test("Smart Add names the day the monthly limit resets and keeps the note", async () => {
    await show(list, {
      lists: [groceries],
      before: async (local) => local.failNext("previewItems", limitReached),
    });
    await field("Add an item").fill("milk, eggs");
    await button("Organize").click();
    await expect
      .element(page.getByText("You've reached this month's limit. It resets on January 1."))
      .toBeVisible();
    await expect.element(field("Add an item")).toHaveValue("milk, eggs");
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

  test("the mic in the field fills quick add with what was said", async () => {
    const { speech } = await show(list, {
      lists: [groceries],
      speech: { reply: { transcript: "milk" } },
    });
    await field("Add an item").fill("oat");
    await button("Dictate").click();
    await expect.element(field("Add an item")).toHaveValue("oat milk");
    await expect.element(button("Dictate")).toHaveAttribute("aria-selected", "false");
    expect(speech.read()).toEqual([{ call: "listen", language: "en", locale: "en-US" }]);
  });

  test("the mic shows it is listening and a second tap stops it", async () => {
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

  test("there's no mic where the phone can't recognize speech", async () => {
    await show(list, { lists: [groceries], speech: { supported: false } });
    await expect.element(field("Add an item")).toBeVisible();
    expect(button("Dictate").query()).toBeNull();
    await field("Add an item").fill("milk");
    await expect.element(button("Organize")).toBeVisible();
  });

  test("speaks Brazilian Portuguese", async () => {
    const { client, speech } = await show(list, {
      locale: "pt-BR",
      lists: [groceries],
      speech: { reply: { error: "permission_denied" } },
      before: async (local) => local.failNext("previewItems", limitReached),
    });
    await button("Ditar").click();
    await expect.element(page.getByText("Permita o microfone para ditar.")).toBeVisible();
    expect(speech.read()).toEqual([{ call: "listen", language: "pt-BR", locale: "pt-BR" }]);
    await field("Adicione um item").fill("manteiga");
    await button("Adicionar").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "manteiga"]);
    await field("Adicione um item").fill("leite, ovos");
    await button("Organizar").click();
    await expect
      .element(page.getByText("Você chegou ao limite deste mês. Ele renova em 1 de janeiro."))
      .toBeVisible();
  });
});
