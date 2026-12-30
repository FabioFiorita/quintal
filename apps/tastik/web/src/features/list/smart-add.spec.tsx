import type { ListSeed } from "@tastik/client/sandbox";
import { TastikApiError } from "@tastik/client";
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

const noteOf = (length: number) => "milk, eggs, ".repeat(400).slice(0, length);

describe("Smart Add", () => {
  const { state, open } = useTestApp(320);
  const field = (name: string) => page.getByRole("textbox", { name });

  async function openGroceries(
    locale: "en" | "pt-BR" = "en",
    before?: NonNullable<Parameters<typeof open>[1]>["before"],
  ) {
    const client = await open("/", { lists: [groceries], locale, before });
    const [summary] = await client.listLists();
    await state.router.router.navigate({
      to: "/lists/$listId",
      params: { listId: summary?.id ?? "" },
    });
    return { client, listId: summary?.id ?? "" };
  }

  test("says when a note is over its 4,000 characters, keeps it, and adds nothing", async () => {
    const { client, listId } = await openGroceries();
    const long = noteOf(4_001);
    await field("New item").fill(long);
    await page.getByRole("button", { name: "Smart Add" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect
      .element(
        page.getByText(
          "You can write up to 4,000 characters at a time. Shorten the text or add it in parts.",
        ),
      )
      .toBeVisible();
    await expect.element(field("New item")).toHaveValue(long);
    expect((await client.getList(listId)).items.map((item) => item.name)).toEqual(["Bread"]);
  });

  test("names the day the monthly limit resets and keeps what was typed", async () => {
    const { client, listId } = await openGroceries("en", (local) =>
      local.failNext(
        "smartAddItems",
        new TastikApiError(429, {
          error: "ai_limit_reached",
          resetsAt: "2027-01-01T00:00:00.000Z",
        }),
      ),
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

  test("with a tag filter on, what Smart Add adds gets the tag, and Undo removes it all", async () => {
    const { client, listId } = await openGroceries("en", (local) =>
      local.ai.answer({ items: [draft({ name: "Basil" }), draft({ name: "Mint", count: 2 })] }),
    );
    const tagId = client.newId();
    await client.createTag(listId, { id: tagId, name: "Garden" });
    await page.getByRole("button", { name: /^Sort and show:/ }).click();
    await page.getByRole("menuitemradio", { name: "Garden" }).click();
    await userEvent.keyboard("{Escape}");
    await field("New item").fill("basil and mint");
    await page.getByRole("button", { name: "Smart Add" }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    const items = async () => (await client.getList(listId)).items;
    await expect
      .poll(async () => (await items()).filter((item) => item.tagId === tagId))
      .toHaveLength(2);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect.poll(async () => (await items()).map(({ name }) => name)).toEqual(["Bread"]);
  });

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
    expect(document.documentElement.scrollWidth).toBe(320);
  });
});
