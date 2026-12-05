import { localPassword } from "@quintal/auth/client/local";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("search and keyboard shortcuts at %i pixels", (width) => {
  const { open } = useTestApp(width);
  const dialog = () => page.getByRole("dialog");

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
      .element(page.getByRole("dialog").getByRole("textbox", { name: "Item name" }))
      .toHaveValue("Oat milk");
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect
      .element(page.getByText("Everything here is done.", { exact: false }))
      .toBeVisible();
  });

  test("says when nothing matches", async () => {
    open("/", { lists: [{ name: "Groceries", kind: "simple" }] });
    await page.getByRole("button", { name: "Search" }).click();
    await dialog().getByRole("searchbox").fill("zebra");
    await expect.element(dialog().getByText("Nothing matches “zebra”.")).toBeVisible();
  });

  test("N starts a new list or a new item, and Ctrl+S saves the item editor", async () => {
    const client = open("/", {
      lists: [{ name: "Trip", kind: "simple", items: [{ name: "Map" }] }],
    });
    await expect.element(page.getByRole("link", { name: "Trip" })).toBeVisible();
    await userEvent.keyboard("n");
    await expect.element(page.getByRole("textbox", { name: "List name" })).toHaveFocus();
    await expect.element(page.getByRole("textbox", { name: "List name" })).toHaveValue("");
    await page.getByRole("link", { name: "Trip" }).click();
    await userEvent.keyboard("n");
    await expect.element(page.getByRole("textbox", { name: "New item" })).toHaveFocus();
    await userEvent.keyboard("Snacks");
    await expect.element(page.getByRole("textbox", { name: "New item" })).toHaveValue("Snacks");
    await page.getByRole("button", { name: "Edit Map" }).click();
    await dialog().getByRole("textbox", { name: "Item name" }).fill("City map");
    await userEvent.keyboard("{Control>}s{/Control}");
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    const [trip] = await client.listLists();
    await expect
      .poll(async () => (await client.getList(trip?.id ?? "")).items.map((item) => item.name))
      .toEqual(["City map"]);
  });

  test("speaks Brazilian Portuguese", async () => {
    open("/", { locale: "pt-BR", lists: [{ name: "Mercado", kind: "simple" }] });
    await page.getByRole("button", { name: "Buscar" }).click();
    await dialog().getByRole("searchbox", { name: "Buscar listas, itens e etiquetas" }).fill("me");
    await expect.element(dialog().getByText("Digite pelo menos 3 caracteres.")).toBeVisible();
    await dialog().getByRole("searchbox").fill("merc");
    await expect.element(dialog().getByRole("link", { name: "Mercado Lista" })).toBeVisible();
  });

  test.each(["/sign-in", "/sign-up", "/forgot-password", "/reset-password?token=abc", "/nowhere"])(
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
    await expect.element(page.getByRole("button", { name: "Search" })).toBeVisible();
  });
});
