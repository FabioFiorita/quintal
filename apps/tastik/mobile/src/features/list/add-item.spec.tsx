import { TastikApiError } from "@tastik/client";
import type { ListSeed } from "@tastik/client/local";
import type { ItemDraft } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "./screen.tsx";

function draft(fields: Partial<ItemDraft> & Pick<ItemDraft, "name">): ItemDraft {
  return { kind: null, count: null, amount: null, stage: null, ...fields };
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
    await page.getByRole("button", { name: "Smart Add" }).click();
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
    await field("Add an item").fill("paint the fence");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await expect.element(page.getByText("paint the fence", { exact: true })).toBeVisible();
    await expect.element(field("Add an item")).toHaveValue("");
  });

  test("Smart Add names the day the monthly limit resets and keeps the note", async () => {
    await show(list, {
      lists: [groceries],
      before: async (local) => local.failNext("smartAddItems", limitReached),
    });
    await field("Add an item").fill("milk, eggs");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await expect
      .element(page.getByText("You've reached this month's limit. It resets on January 1."))
      .toBeVisible();
    await expect.element(field("Add an item")).toHaveValue("milk, eggs");
  });

  test("dictation fills quick add with what was said", async () => {
    const { speech } = await show(list, {
      lists: [groceries],
      speech: { reply: { transcript: "milk" } },
    });
    await page.getByRole("button", { name: "Dictate" }).click();
    await expect.element(field("Add an item")).toHaveValue("milk");
    expect(speech.read()).toEqual([{ call: "listen", language: "en", locale: "en-US" }]);
  });

  test("there's no mic where the phone can't recognize speech", async () => {
    await show(list, { lists: [groceries], speech: { supported: false } });
    await expect.element(field("Add an item")).toBeVisible();
    expect(page.getByRole("button", { name: "Dictate" }).query()).toBeNull();
    await expect.element(page.getByRole("button", { name: "Smart Add" })).toBeVisible();
  });

  test("speaks Brazilian Portuguese", async () => {
    const { speech } = await show(list, {
      locale: "pt-BR",
      lists: [groceries],
      speech: { reply: { error: "permission_denied" } },
      before: async (local) => local.failNext("smartAddItems", limitReached),
    });
    await page.getByRole("button", { name: "Ditar" }).click();
    await expect.element(page.getByText("Permita o microfone para ditar.")).toBeVisible();
    expect(speech.read()).toEqual([{ call: "listen", language: "pt-BR", locale: "pt-BR" }]);
    await field("Adicione um item").fill("leite, ovos");
    await page.getByRole("button", { name: "Adição inteligente" }).click();
    await expect
      .element(page.getByText("Você chegou ao limite deste mês. Ele renova em 1 de janeiro."))
      .toBeVisible();
  });
});
