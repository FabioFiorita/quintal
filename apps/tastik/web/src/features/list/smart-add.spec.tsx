import { TastikApiError } from "@tastik/client";
import type { ListSeed } from "@tastik/client/local";
import type { SmartAddDraft } from "@tastik/contracts";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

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

const noteOf = (length: number) => "milk, eggs, ".repeat(400).slice(0, length);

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

  test("undo addition removes the Smart Add batch together", async () => {
    const { client, listId } = await openGroceries("en", (local) =>
      local.ai.answer({ items: [draft({ name: "Rice" }), draft({ name: "Milk" })] }),
    );
    await field("New item").fill("Rice, Milk");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect.element(page.getByText("2 items added")).toBeVisible();
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect
      .poll(async () => (await client.getList(listId)).items.map((i) => i.name))
      .toEqual(["Bread"]);
  });

  test("takes a note of 4,000 characters", async () => {
    const { client, listId } = await openGroceries("en", (local) =>
      local.ai.answer({ items: [draft({ name: "Milk" })] }),
    );
    await field("New item").fill(noteOf(4_000));
    await page.getByRole("button", { name: "Smart Add" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect.element(page.getByText("Milk", { exact: true })).toBeVisible();
    await expect.element(field("New item")).toHaveValue("");
    expect((await client.getList(listId)).items.map((item) => item.name)).toEqual([
      "Bread",
      "Milk",
    ]);
  });

  test("says when only the first 50 items were added", async () => {
    const { client, listId } = await openGroceries("en", (local) =>
      local.ai.answer({
        items: Array.from({ length: 51 }, (_, index) => draft({ name: `Thing ${index + 1}` })),
      }),
    );
    await field("New item").fill("a very long list");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect
      .element(page.getByRole("status").filter({ hasText: "Only the first 50 items were added." }))
      .toBeVisible();
    expect((await client.getList(listId)).items).toHaveLength(51);
  });

  test("says when a note is over its 4,000 characters, keeps it, and adds nothing", async () => {
    const { client, listId } = await openGroceries();
    const long = noteOf(4_001);
    await field("New item").fill(long);
    await page.getByRole("button", { name: "Smart Add" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect
      .element(
        page.getByText(
          "Smart Add takes up to 4,000 characters at a time. Shorten the text or add it in parts.",
        ),
      )
      .toBeVisible();
    await expect.element(field("New item")).toHaveValue(long);
    expect((await client.getList(listId)).items.map((item) => item.name)).toEqual(["Bread"]);
  });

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
    await page.getByRole("button", { name: "Add", exact: true }).click();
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

  test("says AI features aren't available when the model fails, and keeps the note as one plain item", async () => {
    const { client, listId } = await openGroceries();
    await field("New item").fill("paint the fence");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect.element(page.getByText("paint the fence", { exact: true })).toBeVisible();
    await expect.element(field("New item")).toHaveValue("");
    expect((await client.getList(listId)).items.map((item) => item.name)).toEqual([
      "Bread",
      "paint the fence",
    ]);
    await expect
      .element(
        page.getByText(
          "AI features aren't available right now. Your text became one item. Edit it, or add items one by one.",
        ),
      )
      .toBeVisible();
    expect(page.getByRole("main").getByRole("alert").query()).toBeNull();
  });

  test("names the day the monthly limit resets and keeps what was typed", async () => {
    const { client, listId } = await openGroceries("en", (local) =>
      local.failNext("smartAddItems", limitReached),
    );
    await field("New item").fill("milk, eggs");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect
      .element(page.getByRole("main").getByRole("alert"))
      .toHaveTextContent("You've reached this month's limit. It resets on January 1.");
    await expect.element(field("New item")).toHaveValue("milk, eggs");
    expect((await client.getList(listId)).items).toHaveLength(1);
  });

  test("speaks Brazilian Portuguese", async () => {
    await openGroceries("pt-BR", (local) => local.failNext("smartAddItems", limitReached));
    await field("Novo item").fill("leite, ovos");
    await page.getByRole("button", { name: "Adição inteligente" }).click();
    await page.getByRole("button", { name: "Adicionar", exact: true }).click();
    await expect
      .element(page.getByRole("main").getByRole("alert"))
      .toHaveTextContent("Você chegou ao limite deste mês. Ele renova em 1 de janeiro.");
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test.each(["unchanged", "checked", "renamed", "stepped"])(
    "Undo after tagging a Smart Add batch when an item is %s",
    async (change) => {
      const pending = Promise.withResolvers<void>();
      const release = Promise.withResolvers<void>();
      const tag = { id: "" };
      const { client, listId } = await openGroceries("en", (local) => {
        local.ai.answer({ items: [draft({ name: "Basil" }), draft({ name: "Mint", count: 2 })] });
        const bulk = local.bulkItems.bind(local);
        local.bulkItems = async (id, input) => {
          if (input.action === "tag") {
            pending.resolve();
            await release.promise;
          }
          return bulk(id, input);
        };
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
      await page.getByRole("button", { name: "Add", exact: true }).click();
      await pending.promise;
      const mint = (await client.getList(listId)).items.find((item) => item.name === "Mint")!;
      if (change === "stepped") await client.updateItem(listId, mint.id, { count: 3 });
      if (change === "checked") await client.updateItem(listId, mint.id, { done: true });
      if (change === "renamed")
        await client.updateItem(listId, mint.id, { name: "Peppermint", version: mint.version });
      release.resolve();
      const name = change === "renamed" ? "Peppermint" : "Mint";
      await expect.element(page.getByText(name, { exact: true })).toBeVisible();
      await expect
        .poll(async () =>
          (await client.getList(listId)).items
            .filter((item) => item.tagId === tag.id)
            .map((item) => item.name),
        )
        .toEqual(["Basil", name]);
      await page.getByRole("button", { name: "Undo", exact: true }).click();
      const expected =
        change === "unchanged"
          ? [{ name: "Bread" }]
          : [
              { name: "Bread" },
              { name: "Basil" },
              { name, count: change === "stepped" ? 3 : 2, done: change === "checked" },
            ];
      const refusal = page.getByText("This item changed elsewhere. Review it and save again.");
      await expect.poll(() => refusal.elements().length > 0).toBe(change !== "unchanged");
      await expect.poll(async () => (await client.getList(listId)).items).toMatchObject(expected);
    },
  );

  test("Smart Add is a mode: Enter adds smartly while it's on and plainly once it's off", async () => {
    const { client, listId } = await openGroceries("en", (local) =>
      local.ai.answer({ items: [draft({ name: "Milk" }), draft({ name: "Eggs" })] }),
    );
    const toggle = page.getByRole("button", { name: "Smart Add" });
    await expect.element(toggle).toHaveAttribute("aria-pressed", "false");
    await expect.element(field("New item")).toHaveAttribute("placeholder", "Add an item");
    await toggle.click();
    await expect.element(toggle).toHaveAttribute("aria-pressed", "true");
    await expect.element(field("New item")).toHaveAttribute("placeholder", "Describe your items…");
    await field("New item").fill("milk and eggs");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Eggs", { exact: true })).toBeVisible();
    await expect.element(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.click();
    await expect.element(toggle).toHaveAttribute("aria-pressed", "false");
    await field("New item").fill("butter and jam");
    await userEvent.keyboard("{Enter}");
    await expect
      .poll(async () => (await client.getList(listId)).items.map((item) => item.name))
      .toEqual(["Bread", "Milk", "Eggs", "butter and jam"]);
  });

  test("the Add button adds what was typed without pressing Enter", async () => {
    const { client, listId } = await openGroceries();
    const add = page.getByRole("button", { name: "Add", exact: true });
    await expect.element(add).toHaveAttribute("type", "submit");
    await field("New item").fill("Olive oil");
    await add.click();
    await expect.element(field("New item")).toHaveValue("");
    await expect
      .poll(async () => (await client.getList(listId)).items.map((item) => item.name))
      .toEqual(["Bread", "Olive oil"]);
    const bar = field("New item").element().parentElement!;
    const input = bar.querySelector("input")!.getBoundingClientRect();
    for (const button of bar.querySelectorAll("button")) {
      const box = button.getBoundingClientRect();
      expect(box.left).toBeGreaterThanOrEqual(input.left);
      expect(box.right).toBeLessThanOrEqual(input.right);
    }
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("names the mode and the Add button in Brazilian Portuguese", async () => {
    await openGroceries("pt-BR");
    await expect.element(field("Novo item")).toHaveAttribute("placeholder", "Adicione um item");
    await page.getByRole("button", { name: "Adição inteligente" }).click();
    await expect.element(field("Novo item")).toHaveAttribute("placeholder", "Descreva os itens…");
    await expect
      .element(page.getByRole("button", { name: "Adicionar", exact: true }))
      .toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
  });
});
