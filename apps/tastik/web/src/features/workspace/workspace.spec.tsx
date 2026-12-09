import { createLocalTastikClient, createLocalTastikWorld } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const heading = () => page.getByRole("heading", { level: 1 });
const sidebarLists = () => page.getByRole("list", { name: "Your lists" });

describe("the workspace on a wide screen", () => {
  const { open } = useTestApp(1280);

  test("opens the last list, lists every list with what's left, and has no footer", async () => {
    const client = open("/", {
      lists: [
        {
          name: "Groceries",
          kind: "simple",
          items: [{ name: "Milk" }, { name: "Eggs", done: true }],
        },
        { name: "Packing", kind: "simple" },
      ],
    });
    await expect.element(heading()).toBeVisible();
    await expect.element(sidebarLists().getByRole("link")).toHaveLength(2);
    await expect
      .element(sidebarLists().getByRole("listitem").filter({ hasText: "Groceries" }))
      .toHaveTextContent("Groceries1");
    const ids = new Map((await client.listLists()).map((list) => [list.name, list.id]));
    for (const name of ["Packing", "Groceries"]) {
      await sidebarLists().getByRole("link", { name }).click();
      await expect.element(heading()).toHaveTextContent(name);
      await expect
        .element(sidebarLists().getByRole("link", { name }))
        .toHaveAttribute("aria-current", "page");
      await expect.poll(async () => (await client.preferences()).lastListId).toBe(ids.get(name));
    }
    await page.getByRole("link", { name: "Tastik, your lists" }).click();
    await expect.element(heading()).toHaveTextContent("Groceries");
    expect(page.getByRole("contentinfo").query()).toBeNull();
    expect(document.documentElement.scrollWidth).toBe(1280);
  });

  test("makes a list from the sidebar and opens it", async () => {
    open("/", { lists: [{ name: "Packing", kind: "simple" }] });
    await expect.element(heading()).toHaveTextContent("Packing");
    await page.getByRole("button", { name: "New list" }).click();
    const dialog = page.getByRole("dialog", { name: "New list" });
    await expect.element(dialog.getByRole("textbox", { name: "Description" })).toHaveFocus();
    await dialog.getByRole("button", { name: "Name it" }).click();
    await dialog.getByRole("textbox", { name: "Name", exact: true }).fill("Kitchen");
    await dialog.getByRole("button", { name: "Create", exact: true }).click();
    await expect.element(heading()).toHaveTextContent("Kitchen");
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(sidebarLists().getByRole("link", { name: "Kitchen" })).toBeVisible();
  });

  test("names an icon button in a tooltip that never catches the click next to it", async () => {
    open("/", { lists: [{ name: "Packing", kind: "simple" }] });
    await expect.element(heading()).toHaveTextContent("Packing");
    await page.getByRole("button", { name: /^Sort lists/ }).hover();
    await expect.element(page.getByRole("tooltip")).toHaveTextContent("Sort lists");
    await page.getByRole("button", { name: "New list" }).click();
    await expect.element(page.getByRole("dialog", { name: "New list" })).toBeVisible();
  });

  test("answers an invitation in the sidebar and opens the shared list", async () => {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const list = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.invite(list.id, { email: "bea@example.com" });
    open("/", { world, account: "bea@example.com", name: "Bea" });
    await expect.element(heading()).toHaveTextContent("Your lists");
    await page.getByRole("button", { name: "Accept Groceries" }).click();
    await expect.element(heading()).toHaveTextContent("Groceries");
    await expect.element(sidebarLists().getByRole("img", { name: "Shared" })).toBeInTheDocument();
  });

  test("docks the item editor beside the list, and Esc closes it", async () => {
    open("/", { lists: [{ name: "Groceries", kind: "simple", items: [{ name: "Milk" }] }] });
    await page.getByRole("button", { name: "Edit Milk" }).click();
    const editor = page.getByRole("complementary", { name: "Edit item" });
    await expect.element(editor.getByRole("textbox", { name: "Item name" })).toHaveValue("Milk");
    expect(page.getByRole("dialog").query()).toBeNull();
    await expect.element(heading()).toHaveTextContent("Groceries");
    expect(document.documentElement.scrollWidth).toBe(1280);
    await userEvent.keyboard("{Escape}");
    await expect.element(editor).not.toBeInTheDocument();
  });
});

describe("the workspace on a narrower desktop window", () => {
  const { open } = useTestApp(900);

  test("keeps the sidebar and opens the item editor as a dialog", async () => {
    open("/", { lists: [{ name: "Groceries", kind: "simple", items: [{ name: "Milk" }] }] });
    await expect.element(heading()).toHaveTextContent("Groceries");
    await expect.element(sidebarLists().getByRole("link", { name: "Groceries" })).toBeVisible();
    await page.getByRole("button", { name: "Edit Milk" }).click();
    await expect.element(page.getByRole("dialog", { name: "Edit item" })).toBeVisible();
    expect(page.getByRole("complementary", { name: "Edit item" }).query()).toBeNull();
    expect(document.documentElement.scrollWidth).toBe(900);
  });
});
