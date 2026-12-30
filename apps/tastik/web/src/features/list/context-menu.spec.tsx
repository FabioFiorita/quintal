import type { ListSeed } from "@tastik/client/sandbox";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe("right-clicking an item", () => {
  const { state, open } = useTestApp(1280);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const closed = () => expect.element(page.getByRole("menu")).not.toBeInTheDocument();

  async function openList(
    list: ListSeed,
    options: { locale?: "en" | "pt-BR"; subscribed?: boolean } = {},
  ) {
    const client = await open("/", { lists: [list], ...options });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    const names = async () => (await client.getList(listId)).items.map((item) => item.name);
    return { client, listId, names };
  }

  test("opens Edit, Duplicate, Copy name and Delete on a simple row", async () => {
    const copied = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const { names } = await openList({
      name: "Trip",
      kind: "simple",
      items: [{ name: "Tickets" }, { name: "Hotel" }],
    });
    const row = page.getByRole("listitem").filter({ hasText: "Tickets" });
    await row.click({ button: "right" });
    const menu = page.getByRole("menu");
    await expect
      .poll(() => [...document.querySelectorAll('[role="menuitem"]')].map((i) => i.textContent))
      .toEqual(expect.arrayContaining(["Edit", "Duplicate", "Copy name", "Delete"]));
    await expect
      .element(menu.getByRole("menuitem", { name: "Delete" }))
      .toHaveAttribute("data-variant", "destructive");

    await menu.getByRole("menuitem", { name: "Copy name" }).click();
    expect(copied).toHaveBeenCalledWith("Tickets");
    await closed();

    await row.click({ button: "right" });
    await page.getByRole("menu").getByRole("menuitem", { name: "Duplicate" }).click();
    await expect.poll(names).toEqual(["Tickets", "Tickets", "Hotel"]);
    await closed();

    await page.getByRole("listitem").filter({ hasText: "Hotel" }).click({ button: "right" });
    await page.getByRole("menu").getByRole("menuitem", { name: "Delete" }).click();
    await expect.poll(names).toEqual(["Tickets", "Tickets"]);
    await closed();

    await page
      .getByRole("listitem")
      .filter({ hasText: "Tickets" })
      .first()
      .click({ button: "right" });
    await page.getByRole("menu").getByRole("menuitem", { name: "Edit" }).click();
    await expect.element(page.getByRole("textbox", { name: "Item name" })).toHaveValue("Tickets");
  });

  test("leaves the browser's own menu on the amount field and the item's link", async () => {
    await openList({
      name: "Costs",
      kind: "calculator",
      items: [{ name: "Taxi", amount: 30, url: "https://example.com/receipt" }],
    });
    await page.getByRole("button", { name: "Taxi, amount" }).click();
    const amount = page.getByLabelText("Taxi, amount");
    const link = page.getByRole("link", { name: "Open link to example.com" });
    await expect.element(amount).toBeVisible();
    for (const target of [amount, link]) {
      const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2 });
      target.element().dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    await expect.element(page.getByRole("menu")).not.toBeInTheDocument();
  });
});
