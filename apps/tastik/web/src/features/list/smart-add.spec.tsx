import { TastikApiError } from "@tastik/client";
import type { ListSeed } from "@tastik/client/local";
import type { ItemDraft } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

function draft(fields: Partial<ItemDraft> & Pick<ItemDraft, "name">): ItemDraft {
  return { kind: null, count: null, amount: null, stage: null, ...fields };
}

const groceries: ListSeed = { name: "Groceries", kind: "multi", items: [{ name: "Bread" }] };
const limitReached = new TastikApiError(429, {
  error: "ai_limit_reached",
  resetsAt: "2027-01-01T00:00:00.000Z",
});

describe.each([1280, 320])("Smart Add at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const field = (name: string) => page.getByRole("textbox", { name });

  async function openGroceries(
    locale: "en" | "pt-BR" = "en",
    before?: NonNullable<Parameters<typeof open>[1]>["before"],
  ) {
    const client = open("/", { lists: [groceries], locale, before });
    const [summary] = await client.listLists();
    await state.router.router.navigate({
      to: "/lists/$listId",
      params: { listId: summary?.id ?? "" },
    });
    return { client, listId: summary?.id ?? "" };
  }

  test("turns a messy note into typed items with their values", async () => {
    const { client, listId } = await openGroceries("en", (local) =>
      local.ai.answer({
        items: [
          draft({ name: "Milk" }),
          draft({ name: "Eggs", count: 12 }),
          draft({ name: "Coffee", kind: "calculator", amount: 8.9 }),
        ],
      }),
    );
    await field("New item").fill("milk, a dozen eggs, coffee 8.90");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await expect.element(page.getByText("Coffee", { exact: true })).toBeVisible();
    await expect.element(field("New item")).toHaveValue("");
    expect((await client.getList(listId)).items).toEqual([
      expect.objectContaining({ name: "Bread", kind: "simple" }),
      expect.objectContaining({ name: "Milk", kind: "simple" }),
      expect.objectContaining({ name: "Eggs", kind: "stepper", count: 12 }),
      expect.objectContaining({ name: "Coffee", kind: "calculator", amount: 8.9 }),
    ]);
    await expect.element(page.getByText("12", { exact: true })).toBeVisible();
    await expect.element(page.getByText("8.9", { exact: true }).first()).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("keeps the note as one plain item when the model fails", async () => {
    const { client, listId } = await openGroceries();
    await field("New item").fill("paint the fence");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await expect.element(page.getByText("paint the fence", { exact: true })).toBeVisible();
    await expect.element(field("New item")).toHaveValue("");
    expect((await client.getList(listId)).items.map((item) => item.name)).toEqual([
      "Bread",
      "paint the fence",
    ]);
    expect(page.getByRole("alert").query()).toBeNull();
  });

  test("names the day the monthly limit resets and keeps what was typed", async () => {
    const { client, listId } = await openGroceries("en", (local) =>
      local.failNext("smartAddItems", limitReached),
    );
    await field("New item").fill("milk, eggs");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You've reached this month's limit. It resets on January 1.");
    await expect.element(field("New item")).toHaveValue("milk, eggs");
    expect((await client.getList(listId)).items).toHaveLength(1);
  });

  test("speaks Brazilian Portuguese", async () => {
    await openGroceries("pt-BR", (local) => local.failNext("smartAddItems", limitReached));
    await field("Novo item").fill("leite, ovos");
    await page.getByRole("button", { name: "Adição inteligente" }).click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Você chegou ao limite deste mês. Ele renova em 1 de janeiro.");
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("adds the new items to the tag the list is showing", async () => {
    const tag = { id: "" };
    const { client, listId } = await openGroceries("en", (local) => {
      local.ai.answer({ items: [draft({ name: "Basil" }), draft({ name: "Mint" })] });
      void local.listLists().then(async ([list]) => {
        tag.id = local.newId();
        await local.createTag(list?.id ?? "", { id: tag.id, name: "Garden" });
      });
    });
    await expect.poll(() => tag.id).not.toBe("");
    await page.getByRole("button", { name: /^Sort and show:/ }).click();
    await page.getByRole("menuitemradio", { name: "Garden" }).click();
    await userEvent.keyboard("{Escape}");
    await field("New item").fill("basil and mint");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await expect.element(page.getByText("Mint", { exact: true })).toBeVisible();
    await expect
      .poll(async () =>
        (await client.getList(listId)).items
          .filter((item) => item.tagId === tag.id)
          .map((item) => item.name),
      )
      .toEqual(["Basil", "Mint"]);
  });
});
