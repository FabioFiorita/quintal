import type { ListSeed } from "@tastik/client/sandbox";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

afterEach(() => onlineManager.setOnline(true));

const nextPaint = () => new Promise(requestAnimationFrame);

describe("the item editor", () => {
  const { state, open } = useTestApp(320);
  const dialog = () => page.getByRole("dialog");
  const field = (name: string) => dialog().getByRole("textbox", { name, exact: true });
  const save = () => dialog().getByRole("button", { name: "Save" }).click();

  async function openList(lists: ListSeed[]) {
    const client = await open("/", { lists });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    const items = async () => (await client.getList(listId)).items;
    return { client, listId, items };
  }

  test("edits the name, notes, link and step, shows them on the row, and removes the link", async () => {
    const { items } = await openList([
      { name: "Groceries", kind: "stepper", items: [{ name: "Egs" }] },
    ]);
    await page.getByRole("button", { name: "Edit Egs" }).click();
    await field("Item name").fill("Eggs");
    await field("Notes").fill("Free range\nThe big box");
    await field("Link").fill("https://example.com/x");
    await dialog().getByRole("textbox", { name: "Step" }).fill("6");
    await save();
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(page.getByText("Free range", { exact: true })).toBeVisible();
    await expect.element(page.getByText("The big box")).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("link", { name: "Open link to example.com" }))
      .toHaveAttribute("href", "https://example.com/x");
    await expect.poll(items).toMatchObject([
      {
        name: "Eggs",
        notes: "Free range\nThe big box",
        url: "https://example.com/x",
        step: 6,
      },
    ]);
    await page.getByRole("button", { name: "Edit Eggs" }).click();
    await expect.element(field("Notes")).toHaveValue("Free range\nThe big box");
    await field("Link").click();
    await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}{Backspace}");
    await save();
    await expect.poll(items).toMatchObject([{ name: "Eggs", url: null }]);
  });

  test("keeps a refused new tag open with its reason and leaves the tag as it was", async () => {
    const { client, listId, items } = await openList([
      { name: "Chores", kind: "simple", items: [{ name: "Dishes" }] },
    ]);
    await client.createTag(listId, { id: crypto.randomUUID(), name: "Home" });
    await page.getByRole("button", { name: "Edit Dishes" }).click();
    await dialog().getByRole("button", { name: "New tag" }).click();
    await field("New tag").fill("home");
    await userEvent.keyboard("{Enter}");
    await expect.element(dialog().getByText("A tag already uses this name.")).toBeVisible();
    await expect.element(field("New tag")).toHaveValue("home");
    await dialog().getByRole("button", { name: "Cancel new tag" }).click();
    await expect.element(dialog().getByRole("button", { name: "Tag: No tag" })).toBeVisible();
    await save();
    expect((await items())[0]?.tagId).toBeNull();
  });

  test("a click outside asks before losing what was typed, and closes when nothing changed", async () => {
    await openList([{ name: "Groceries", kind: "simple", items: [{ name: "Eggs" }] }]);
    const clickOutside = () =>
      userEvent.click(document.body, { position: { x: 2, y: 2 }, force: true });
    const question = page.getByRole("alertdialog", { name: "Discard changes?" });
    await page.getByRole("button", { name: "Edit Eggs" }).click();
    await field("Notes").fill("Free range");
    await clickOutside();
    await expect.element(question).toBeVisible();
    await clickOutside();
    await question.getByRole("button", { name: "Keep editing" }).click();
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(field("Notes")).toHaveValue("Free range");
    await field("Notes").fill("");
    await clickOutside();
    await expect.element(dialog()).not.toBeInTheDocument();
    expect(question.query()).toBeNull();
  });

  test("Close asks before losing what was typed, and doesn't ask when nothing changed", async () => {
    const { items } = await openList([
      { name: "Groceries", kind: "simple", items: [{ name: "Eggs" }] },
    ]);
    const close = () => dialog().getByRole("button", { name: "Close" }).click();
    const question = page.getByRole("alertdialog", { name: "Discard changes?" });
    await page.getByRole("button", { name: "Edit Eggs" }).click();
    await field("Notes").fill("Free range");
    await field("Notes").fill("");
    await close();
    await expect.element(dialog()).not.toBeInTheDocument();
    expect(question.query()).toBeNull();

    await page.getByRole("button", { name: "Edit Eggs" }).click();
    await field("Notes").fill("Free range");
    await close();
    await question.getByRole("button", { name: "Keep editing" }).click();
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(field("Notes")).toHaveValue("Free range");
    await userEvent.keyboard("{Escape}");
    await question.getByRole("button", { name: "Discard" }).click();
    await expect.element(dialog()).not.toBeInTheDocument();
    expect((await items())[0]?.notes).toBe("");
  });

  test("refuses a link that isn't http or https", async () => {
    const { items } = await openList([
      { name: "Reading", kind: "simple", items: [{ name: "Paper" }] },
    ]);
    await page.getByRole("button", { name: "Edit Paper" }).click();
    await field("Link").fill("ftp://x");
    await save();
    await expect
      .element(dialog().getByText("Start the link with https:// or http://."))
      .toBeVisible();
    expect((await items())[0]?.url).toBeNull();
  });

  test("says the item changed elsewhere, shows the newer version, and closes after saving it", async () => {
    const { client, listId, items } = await openList([
      { name: "Groceries", kind: "simple", items: [{ name: "Milk" }] },
    ]);
    await page.getByRole("button", { name: "Edit Milk" }).click();
    await field("Item name").fill("Oat milk");
    const [milk] = await items();
    await client.updateItem(listId, milk?.id ?? "", { name: "Whole milk", version: milk?.version });
    await save();
    await expect
      .element(dialog().getByText("This item changed on another device. Review it and save again."))
      .toBeVisible();
    await expect.element(field("Item name")).toHaveValue("Whole milk");
    expect((await items())[0]?.name).toBe("Whole milk");
    await field("Item name").fill("Oat milk");
    const updateItem = client.updateItem.bind(client);
    Object.assign(client, {
      updateItem: async (...request: Parameters<typeof updateItem>) => {
        await nextPaint();
        await nextPaint();
        return updateItem(...request);
      },
    });
    await save();
    await expect.poll(async () => (await items())[0]?.name).toBe("Oat milk");
    await expect.element(dialog()).not.toBeInTheDocument();
  });

  test("still says the item changed elsewhere after the list refreshed behind the editor", async () => {
    const { client, listId, items } = await openList([
      { name: "Groceries", kind: "simple", items: [{ name: "Milk" }] },
    ]);
    await page.getByRole("button", { name: "Edit Milk" }).click();
    await field("Item name").fill("Oat milk");
    const [milk] = await items();
    await client.updateItem(listId, milk?.id ?? "", { name: "Whole milk", version: milk?.version });
    window.dispatchEvent(new Event("visibilitychange"));
    await expect.element(page.getByText("Whole milk", { exact: true })).toBeInTheDocument();
    await save();
    await expect
      .element(dialog().getByText("This item changed on another device. Review it and save again."))
      .toBeVisible();
    expect((await items())[0]?.name).toBe("Whole milk");
  });

  test("asks for a number when the count is cleared, instead of keeping the old one", async () => {
    const { items } = await openList([
      { name: "Groceries", kind: "stepper", items: [{ name: "Eggs" }] },
    ]);
    const count = dialog().getByRole("textbox", { name: "Count" });
    await page.getByRole("button", { name: "Edit Eggs" }).click();
    await count.fill("");
    await save();
    await expect.element(dialog().getByRole("alert")).toHaveTextContent("Enter a number.");
    await count.fill("12");
    await save();
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.poll(items).toMatchObject([{ count: 12 }]);
  });

  test("a count changed without a connection closes the editor and is saved later", async () => {
    const { items } = await openList([
      { name: "Groceries", kind: "stepper", items: [{ name: "Eggs" }] },
    ]);
    await page.getByRole("button", { name: "Edit Eggs" }).click();
    await dialog().getByRole("textbox", { name: "Count" }).fill("12");
    onlineManager.setOnline(false);
    await save();
    await expect.element(dialog()).not.toBeInTheDocument();
    onlineManager.setOnline(true);
    await expect.poll(items).toMatchObject([{ count: 12 }]);
  });

  test("keeps the editor open and empty with Create another", async () => {
    const { items } = await openList([{ name: "Packing", kind: "simple" }]);
    await page.getByRole("textbox", { name: "New item" }).click();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await dialog().getByText("Create another").click();
    await field("Item name").fill("Passport");
    await dialog().getByRole("button", { name: "Add item" }).click();
    await expect.element(field("Item name")).toHaveValue("");
    await field("Item name").fill("Charger");
    await dialog().getByRole("button", { name: "Add item" }).click();
    await expect.element(field("Item name")).toHaveValue("");
    await expect.element(dialog()).toBeVisible();
    await expect
      .poll(async () => (await items()).map((item) => item.name))
      .toEqual(["Passport", "Charger"]);
  });

  test("makes a tag on the spot and sets it", async () => {
    const { client, listId, items } = await openList([
      { name: "Chores", kind: "simple", items: [{ name: "Dishes" }] },
    ]);
    await page.getByRole("button", { name: "Edit Dishes" }).click();
    await expect.element(field("New tag")).not.toBeInTheDocument();
    await dialog().getByRole("button", { name: "New tag" }).click();
    await expect.element(field("New tag")).toHaveFocus();
    await field("New tag").fill("Errands");
    await userEvent.keyboard("{Escape}");
    await expect.element(field("New tag")).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
    await dialog().getByRole("button", { name: "New tag" }).click();
    await field("New tag").fill("Home");
    await dialog().getByRole("button", { name: "Add tag" }).click();
    await expect.element(dialog().getByRole("button", { name: "Tag: Home" })).toBeVisible();
    await expect.element(field("New tag")).not.toBeInTheDocument();
    await save();
    await expect
      .poll(async () => (await client.getList(listId)).tags.map((tag) => tag.name))
      .toEqual(["Home"]);
    const [home] = (await client.getList(listId)).tags;
    expect((await items())[0]?.tagId).toBe(home?.id);
  });

  test("deletes an item from the editor", async () => {
    const { items } = await openList([
      { name: "Errands", kind: "simple", items: [{ name: "Post" }, { name: "Bank" }] },
    ]);
    await page.getByRole("button", { name: "Edit Bank" }).click();
    await dialog().getByRole("button", { name: "Delete" }).click();
    await expect.poll(async () => (await items()).map((item) => item.name)).toEqual(["Post"]);
  });
});
