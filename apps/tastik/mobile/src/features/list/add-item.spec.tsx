import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { TastikApiError } from "@tastik/client";
import type { ListSeed } from "@tastik/client/local";
import type { SmartAddDraft } from "@tastik/contracts";
import { beforeEach, describe, expect, test } from "vitest";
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

  test("the arrow adds the typed name as one plain item while Smart Add is off", async () => {
    const { client } = await show(list, { lists: [groceries] });
    await expect.element(button("Add")).toHaveAttribute("aria-disabled", "true");
    await expect.element(button("Smart Add")).toHaveAttribute("aria-selected", "false");
    await field("Add an item").fill("milk, eggs");
    await button("Add").click();
    await expect.element(field("Add an item")).toHaveValue("");
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "milk, eggs"]);
  });

  test("Smart Add is a toggle that changes what the arrow does", async () => {
    const { client } = await show(list, {
      lists: [groceries],
      before: async (local) =>
        local.ai.answer({ items: [draft({ name: "Milk" }), draft({ name: "Eggs" })] }),
    });
    await button("Smart Add").click();
    await expect.element(button("Smart Add")).toHaveAttribute("aria-selected", "true");
    await expect
      .element(field("Add an item"))
      .toHaveAttribute("placeholder", "Describe your items…");
    await field("Add an item").fill("milk, eggs");
    await button("Add").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "Milk", "Eggs"]);
    await expect.element(button("Smart Add")).toHaveAttribute("aria-disabled", "false");
    await expect.element(button("Smart Add")).toHaveAttribute("aria-selected", "true");
    await button("Smart Add").click();
    await expect.element(button("Smart Add")).toHaveAttribute("aria-selected", "false");
    await field("Add an item").fill("butter, jam");
    await button("Add").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "Milk", "Eggs", "butter, jam"]);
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
    await button("Smart Add").click();
    await field("Add an item").fill("milk, a dozen eggs, coffee 8.90");
    await button("Add").click();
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

  test("Smart Add keeps the note as one plain item when the model fails", async () => {
    await show(list, { lists: [groceries] });
    await button("Smart Add").click();
    await field("Add an item").fill("paint the fence");
    await button("Add").click();
    await expect.element(page.getByText("paint the fence", { exact: true })).toBeVisible();
    await expect.element(field("Add an item")).toHaveValue("");
  });

  test("Smart Add takes a note of 4,000 characters", async () => {
    const { client } = await show(list, {
      lists: [groceries],
      before: async (local) => local.ai.answer({ items: [draft({ name: "Milk" })] }),
    });
    await button("Smart Add").click();
    await field("Add an item").fill(noteOf(4_000));
    await button("Add").click();
    await expect.element(page.getByText("Milk", { exact: true })).toBeVisible();
    await expect.element(field("Add an item")).toHaveValue("");
    expect(await itemNames(client)).toEqual(["Bread", "Milk"]);
  });

  test("Smart Add says in Portuguese when only the first 50 items were added", async () => {
    const { client } = await show(list, {
      locale: "pt-BR",
      lists: [groceries],
      before: async (local) =>
        local.ai.answer({
          items: Array.from({ length: 51 }, (_, index) => draft({ name: `Coisa ${index + 1}` })),
        }),
    });
    await button("Adição inteligente").click();
    await field("Adicione um item").fill("uma lista bem longa");
    await button("Adicionar").click();
    await expect
      .element(page.getByText("Só os primeiros 50 itens foram adicionados."))
      .toBeVisible();
    expect(await itemNames(client)).toHaveLength(51);
  });

  test("Smart Add says when a note is over its 4,000 characters, keeps it, and adds nothing", async () => {
    const { client } = await show(list, { lists: [groceries] });
    const long = noteOf(4_001);
    await button("Smart Add").click();
    await field("Add an item").fill(long);
    await button("Add").click();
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
      before: async (local) => local.failNext("smartAddItems", limitReached),
    });
    await button("Smart Add").click();
    await field("Add an item").fill("milk, eggs");
    await button("Add").click();
    await expect
      .element(page.getByText("You've reached this month's limit. It resets on January 1."))
      .toBeVisible();
    await expect.element(field("Add an item")).toHaveValue("milk, eggs");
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
    await expect.element(button("Smart Add")).toBeVisible();
  });

  test("speaks Brazilian Portuguese", async () => {
    const { client, speech } = await show(list, {
      locale: "pt-BR",
      lists: [groceries],
      speech: { reply: { error: "permission_denied" } },
      before: async (local) => local.failNext("smartAddItems", limitReached),
    });
    await button("Ditar").click();
    await expect.element(page.getByText("Permita o microfone para ditar.")).toBeVisible();
    expect(speech.read()).toEqual([{ call: "listen", language: "pt-BR", locale: "pt-BR" }]);
    await field("Adicione um item").fill("manteiga");
    await button("Adicionar").click();
    await expect.poll(() => itemNames(client)).toEqual(["Bread", "manteiga"]);
    await button("Adição inteligente").click();
    await expect.element(button("Adição inteligente")).toHaveAttribute("aria-selected", "true");
    await expect
      .element(field("Adicione um item"))
      .toHaveAttribute("placeholder", "Descreva os itens…");
    await field("Adicione um item").fill("leite, ovos");
    await button("Adicionar").click();
    await expect
      .element(page.getByText("Você chegou ao limite deste mês. Ele renova em 1 de janeiro."))
      .toBeVisible();
  });
});
