import { localPassword } from "@quintal/auth/client/local";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("search and keyboard shortcuts at %i pixels", (width) => {
  const { open } = useTestApp(width);
  const dialog = () => page.getByRole("dialog");
  const sidebar = width >= 768;
  const editor = () =>
    width >= 1024
      ? page.getByRole("complementary", { name: "Edit item" })
      : page.getByRole("dialog");
  const showLists = async (label: string) => {
    if (!sidebar) await page.getByRole("button", { name: label }).click();
  };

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
    await expect
      .element(page.getByText("Everything here is done.", { exact: false }))
      .toBeVisible();
  });

  test("says when nothing matches", async () => {
    open("/", { lists: [{ name: "Groceries", kind: "simple" }] });
    await showLists("Show or hide your lists");
    await page.getByRole("button", { name: "Search" }).click();
    await dialog().getByRole("searchbox").fill("zebra");
    await expect.element(dialog().getByText("Nothing matches “zebra”.")).toBeVisible();
  });

  test("N starts a new list or a new item, and Ctrl+S saves the item editor", async () => {
    const client = open("/", { aiChoice: { enabled: true, consented: false } });
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Your lists");
    await userEvent.keyboard("n");
    const description = page.getByRole("textbox", { name: "Description" });
    await expect.element(description).toBeVisible();
    await userEvent.keyboard("Packing");
    expect(description.element()).toHaveValue("Packing");
    await page.getByRole("button", { name: "Name it" }).click();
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

  test("speaks Brazilian Portuguese", async () => {
    open("/", { locale: "pt-BR", lists: [{ name: "Mercado", kind: "simple" }] });
    await showLists("Mostrar ou esconder suas listas");
    await page.getByRole("button", { name: "Buscar" }).click();
    await dialog().getByRole("searchbox", { name: "Buscar listas, itens e etiquetas" }).fill("me");
    await expect.element(dialog().getByText("Digite pelo menos 3 caracteres.")).toBeVisible();
    await dialog().getByRole("searchbox").fill("merc");
    await expect.element(dialog().getByRole("link", { name: "Mercado Lista" })).toBeVisible();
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

  test("offers search once signed in", async () => {
    open("/sign-in", { signedOut: true });
    await page.getByRole("textbox", { name: "Email" }).fill("you@example.com");
    await page.getByLabelText("Password").fill(localPassword);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Your lists");
    await showLists("Show or hide your lists");
    await expect.element(page.getByRole("button", { name: "Search" })).toBeVisible();
  });
});
