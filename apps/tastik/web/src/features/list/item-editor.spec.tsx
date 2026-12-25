import type { ListSeed } from "@tastik/client/local";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";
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
    const client = open("/", { lists });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    const items = async () => (await client.getList(listId)).items;
    return { client, listId, items };
  }

  test("edits the name, notes, link and step, and shows them on the row", async () => {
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
  });

  test("a click outside keeps the window open with what was typed", async () => {
    await openList([{ name: "Groceries", kind: "simple", items: [{ name: "Eggs" }] }]);
    await page.getByRole("button", { name: "Edit Eggs" }).click();
    await field("Notes").fill("Free range");
    await userEvent.click(document.body, { position: { x: 2, y: 2 }, force: true });
    await nextPaint();
    await expect.element(field("Notes")).toHaveValue("Free range");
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
      .element(dialog().getByText("This item changed elsewhere. Review it and save again."))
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
      .element(dialog().getByText("This item changed elsewhere. Review it and save again."))
      .toBeVisible();
    expect((await items())[0]?.name).toBe("Whole milk");
  });

  test("forgets the change elsewhere once the editor closes", async () => {
    const { client, listId, items } = await openList([
      { name: "Groceries", kind: "simple", items: [{ name: "Milk" }] },
    ]);
    await page.getByRole("button", { name: "Edit Milk" }).click();
    await field("Item name").fill("Oat milk");
    const [milk] = await items();
    await client.updateItem(listId, milk?.id ?? "", { name: "Whole milk", version: milk?.version });
    await save();
    const note = dialog().getByText("This item changed elsewhere. Review it and save again.");
    await expect.element(note).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog()).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Edit Whole milk" }).click();
    await expect.element(field("Item name")).toHaveValue("Whole milk");
    await expect.element(note).not.toBeInTheDocument();
  });

  test("refuses a blank name until it is typed again, then saves it trimmed", async () => {
    const { items } = await openList([
      { name: "Chores", kind: "simple", items: [{ name: "Dishes" }] },
    ]);
    await page.getByRole("button", { name: "Edit Dishes" }).click();
    await field("Item name").fill("  ");
    await save();
    await expect
      .element(dialog().getByRole("alert"))
      .toHaveTextContent("Give it a name, up to 120 characters.");
    await expect.element(field("Item name")).toHaveAttribute("aria-invalid", "true");
    await field("Item name").fill("  Wash   dishes ");
    await expect.element(dialog().getByRole("alert")).not.toBeInTheDocument();
    await save();
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.poll(items).toMatchObject([{ name: "Wash dishes" }]);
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

  test("forgets a refused step once the item becomes simple, and saves", async () => {
    const { items } = await openList([
      { name: "Moving", kind: "multi", items: [{ name: "Boxes", kind: "stepper" }] },
    ]);
    await page.getByRole("button", { name: "Edit Boxes" }).click();
    await dialog().getByRole("textbox", { name: "Step" }).fill("0");
    await save();
    await expect.element(dialog().getByRole("alert")).toHaveTextContent("Enter a number.");
    await dialog().getByRole("radio", { name: "Simple" }).click();
    await expect.element(dialog().getByRole("alert")).not.toBeInTheDocument();
    await save();
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.poll(items).toMatchObject([{ kind: "simple" }]);
  });

  test("shows the next item's details, without the last one's reason, after switching items", async () => {
    await openList([
      { name: "Chores", kind: "simple", items: [{ name: "Dishes" }, { name: "Laundry" }] },
    ]);
    await page.getByRole("button", { name: "Edit Dishes" }).click();
    await field("Item name").fill("");
    await field("Link").fill("ftp://x");
    await save();
    await expect.element(field("Link")).toHaveAttribute("aria-invalid", "true");
    await dialog().getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: "Discard" }).click();
    await expect.element(dialog()).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Edit Laundry" }).click();
    await expect.element(field("Item name")).toHaveValue("Laundry");
    await expect.element(field("Link")).toHaveValue("");
    await expect.element(field("Link")).not.toHaveAttribute("aria-invalid");
    await expect.element(dialog().getByRole("alert")).not.toBeInTheDocument();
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
    await expect.element(dialog().getByRole("button", { name: "New tag" })).toHaveFocus();
    await expect.element(dialog().getByRole("button", { name: "Tag: No tag" })).toBeVisible();
    await save();
    expect((await items())[0]?.tagId).toBeNull();
  });

  test("changes an item's kind in a multi list", async () => {
    const { items } = await openList([
      { name: "Moving", kind: "multi", items: [{ name: "Deposit" }] },
    ]);
    await page.getByRole("button", { name: "Edit Deposit" }).click();
    await dialog().getByRole("radio", { name: "Calculator" }).click();
    await save();
    await expect
      .element(page.getByRole("button", { name: "Deposit, amount" }))
      .toHaveTextContent("0");
    await expect.poll(items).toMatchObject([{ kind: "calculator", amount: 0 }]);
  });

  test("adds up how many of a price", async () => {
    const { items } = await openList([
      { name: "Groceries", kind: "calculator", items: [{ name: "Coffee", amount: 5.9 }] },
    ]);
    await page.getByRole("button", { name: "Edit Coffee" }).click();
    await field("Count").fill("3");
    await save();
    await expect
      .element(page.getByRole("button", { name: "Coffee, amount" }))
      .toHaveTextContent("3 × 5.90");
    await expect.element(page.getByText("17.70", { exact: true })).toBeVisible();
    await expect.poll(items).toMatchObject([{ count: 3, amount: 5.9 }]);
  });

  test("duplicates a ticked item as an unticked copy and copies its title", async () => {
    const { items } = await openList([
      { name: "Errands", kind: "simple", items: [{ name: "Post", done: true, notes: "Stamps" }] },
    ]);
    await page.getByRole("button", { name: "Options for Post" }).click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    await expect.poll(items).toMatchObject([
      { name: "Post", done: true, notes: "Stamps" },
      { name: "Post", done: false, notes: "Stamps" },
    ]);
    expect(page.getByRole("alertdialog").query()).toBeNull();
    const copied = vi.spyOn(navigator.clipboard, "writeText");
    await page.getByRole("button", { name: "Options for Post" }).first().click();
    await page.getByRole("menuitem", { name: "Copy name" }).click();
    await expect.poll(() => copied.mock.calls).toEqual([["Post"]]);
    copied.mockRestore();
  });

  test("says an item's files stay with the original before duplicating it", async () => {
    const client = open("/", {
      lists: [{ name: "Side project", kind: "simple", items: [{ name: "Landing page" }] }],
    });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    const items = async () => (await client.getList(listId)).items;
    const [item] = await items();
    await client.addAttachment(listId, item?.id ?? "", {
      id: client.newId(),
      name: "brief.txt",
      file: new File(["Hero copy"], "brief.txt", { type: "text/plain" }),
    });
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    const asking = page.getByRole("alertdialog", {
      name: "Duplicate Landing page without its files?",
    });
    const duplicate = async () => {
      await page.getByRole("button", { name: "Options for Landing page" }).click();
      await page.getByRole("menuitem", { name: "Duplicate" }).click();
    };
    await expect.element(page.getByRole("img", { name: "Files: 1" })).toBeVisible();
    await duplicate();
    await expect.element(asking.getByText("Files stay with the original.")).toBeVisible();
    await asking.getByRole("button", { name: "Cancel" }).click();
    await expect.element(asking).not.toBeInTheDocument();
    expect(await items()).toHaveLength(1);
    await duplicate();
    await asking.getByRole("button", { name: "Duplicate", exact: true }).click();
    await expect.poll(async () => (await items()).length).toBe(2);
    const { attachments } = await client.getList(listId);
    expect(attachments.map(({ itemId }) => itemId)).toEqual([item?.id]);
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
