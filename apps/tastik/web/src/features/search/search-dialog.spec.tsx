import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe("search and keyboard shortcuts", () => {
  const { open } = useTestApp(1280);
  const dialog = () => page.getByRole("dialog");
  const editor = () => page.getByRole("complementary", { name: "Edit item" });

  test("finds an item and opens it even when completed items are hidden", async () => {
    const client = open("/", {
      lists: [
        { name: "Groceries", kind: "simple", items: [{ name: "Oat milk", done: true }] },
        { name: "Chores", kind: "simple", items: [{ name: "Mop" }] },
      ],
    });
    const [groceries] = await client.listLists();
    await client.updateListPreferences(groceries?.id ?? "", { showCompleted: false });
    await expect.element(page.getByRole("link", { name: "Groceries" })).toBeVisible();
    await userEvent.keyboard("{Control>}f{/Control}");
    await dialog().getByRole("searchbox", { name: "Search lists, items and tags" }).fill("mi");
    await expect.element(dialog().getByText("Type at least 3 characters.")).toBeVisible();
    await dialog().getByRole("searchbox").fill("milk");
    await dialog().getByRole("link", { name: "Oat milk Groceries" }).click();
    await expect
      .element(editor().getByRole("textbox", { name: "Item name" }))
      .toHaveValue("Oat milk");
    await userEvent.keyboard("{Escape}");
    await expect.element(editor()).not.toBeInTheDocument();
    await expect.element(page.getByText("Everything here is done")).toBeVisible();
  });

  test("says when nothing matches", async () => {
    open("/", { lists: [{ name: "Groceries", kind: "simple" }] });
    await page.getByRole("button", { name: "Search" }).click();
    await dialog().getByRole("searchbox").fill("zebra");
    await expect.element(dialog().getByText("Nothing matches “zebra”.")).toBeVisible();
  });

  test("N starts a new list or a new item, and Ctrl+S saves the item editor", async () => {
    const client = open("/", { aiChoice: { enabled: true, consented: false } });
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Your lists");
    await userEvent.keyboard("n");
    const message = page.getByRole("textbox", { name: "Message" });
    await expect.element(message).toBeVisible();
    await userEvent.keyboard("Packing");
    expect(message.element()).toHaveValue("Packing");
    await page.getByRole("button", { name: "Name it" }).click();
    await page.getByRole("button", { name: "Discard" }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Trip");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Trip");
    await expect.element(dialog()).not.toBeInTheDocument();
    await userEvent.keyboard("n");
    await expect.element(page.getByRole("textbox", { name: "New item" })).toHaveFocus();
    await userEvent.keyboard("Map{Enter}");
    await expect.element(page.getByRole("textbox", { name: "New item" })).toHaveValue("");
    await page.getByRole("button", { name: "Edit Map" }).click();
    await editor().getByRole("textbox", { name: "Item name" }).fill("City map");
    await userEvent.keyboard("{Control>}s{/Control}");
    await expect.element(editor()).not.toBeInTheDocument();
    const [trip] = await client.listLists();
    await expect
      .poll(async () => (await client.getList(trip?.id ?? "")).items.map((item) => item.name))
      .toEqual(["City map"]);
  });

  test("R fetches what changed elsewhere, on Your lists and in an open list, without reloading the page", async () => {
    const client = open("/", { lists: [{ name: "Groceries", kind: "simple" }] });
    await expect.element(page.getByRole("link", { name: "Groceries" }).first()).toBeVisible();
    const weekend = await client.createList({
      id: crypto.randomUUID(),
      name: "Weekend",
      kind: "simple",
    });
    await userEvent.keyboard("r");
    await expect.element(page.getByRole("link", { name: "Weekend" }).first()).toBeVisible();
    await page.getByRole("link", { name: "Groceries" }).first().click();
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Groceries");
    const [groceries] = (await client.listLists()).filter((list) => list.id !== weekend.id);
    await client.createItem(groceries?.id ?? "", { id: crypto.randomUUID(), name: "Lemons" });
    await userEvent.keyboard("r");
    await expect.element(page.getByText("Lemons", { exact: true })).toBeVisible();
  });

  test.each(["/sign-in", "/forgot-password", "/reset-password?token=abc", "/nowhere"])(
    "offers no search on %s while signed out, and Ctrl+F opens nothing",
    async (path) => {
      open(path, { signedOut: true });
      await expect.element(page.getByRole("heading", { level: 1 })).toBeVisible();
      await userEvent.keyboard("{Control>}f{/Control}");
      await expect.element(page.getByRole("button", { name: "Search" })).not.toBeInTheDocument();
      await expect.element(dialog()).not.toBeInTheDocument();
    },
  );
});
