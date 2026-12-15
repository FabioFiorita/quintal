import { v4Seed } from "@tastik/client/testing";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

const button = (name: string) => page.getByRole("button", { name, exact: true });
const checkbox = (name: string) => page.getByRole("checkbox", { name, exact: false });

describe("choosing free lists after importing Tastik 4", () => {
  const { open } = useTestApp(1280);

  async function returningUser(lists: typeof v4Seed.lists, existing: string[] = []) {
    let release = () => {};
    const client = open("/", {
      subscribed: false,
      lists: existing.map((name) => ({ name, kind: "simple" })),
      before: (local) => {
        release = local.holdNext("subscription");
      },
    });
    await client.importV4Data({ lists });
    release();
    return client;
  }

  test("switches an editable list, leaving the others available to read", async () => {
    const client = await returningUser(v4Seed.lists, ["Kitchen", "Office", "Garden"]);
    await button("Choose lists").click();
    await checkbox("Groceries, Stepper, 1 of 3 done").click();
    await button("Close").click();
    await button("Choose lists").click();
    await expect.element(checkbox("Groceries")).toBeChecked();
    expect(checkbox("Trip costs").query()).toBeNull();
    await checkbox("Kitchen").click();
    await checkbox("Office").click();
    await expect.element(checkbox("Garden")).toBeDisabled();
    await checkbox("Groceries").click();
    await checkbox("Garden").click();
    await button("Save").click();
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

    await page.getByRole("link", { name: "Groceries" }).click();
    await expect.element(page.getByText("This list is read-only.")).toBeVisible();
    await expect.element(button("Edit Milk")).toBeVisible();
    await page.getByRole("link", { name: "Garden" }).click();
    await page.getByRole("textbox", { name: "New item" }).fill("Seeds");
    await button("Add").click();
    await expect.element(button("Edit Seeds")).toBeVisible();
    await expect.poll(async () => (await client.v4ActiveLists())?.listIds.length).toBe(3);
  });

  test("signing out from an imported list leaves the chooser and its contents behind", async () => {
    const client = await returningUser(v4Seed.lists);
    await page.getByRole("link", { name: "Groceries" }).click();
    await expect.element(button("Edit Milk")).toBeVisible();
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect
      .element(page.getByRole("heading", { level: 1 }))
      .toHaveTextContent("Every list in one place");
    expect(await client.session()).toBeNull();
    expect(button("Choose lists").query()).toBeNull();
    expect(button("Edit Milk").query()).toBeNull();
  });

  test("offers extra features when a returning user chooses to subscribe", async () => {
    await returningUser(v4Seed.lists);
    await page.getByRole("link", { name: "Subscribe" }).click();
    await expect
      .element(page.getByRole("heading", { level: 1 }))
      .toHaveTextContent("Subscribe for all features");
  });

  test("includes completed items in the limit and restores Add after removing extras", async () => {
    const groceries = v4Seed.lists[0]!;
    const items = Array.from({ length: 101 }, (_, index) => ({
      ...groceries.items[0]!,
      name: `Item ${index}`,
      done: index === 100,
    }));
    await returningUser([{ ...groceries, items }]);
    await page.getByRole("link", { name: "Groceries" }).click();
    await expect
      .element(page.getByText("Remove extra items or tags to keep editing, or subscribe."))
      .toBeVisible();
    await button("Options for Item 0").click();
    await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
    await expect
      .element(page.getByText("You’ve reached 100 items. Remove an item or subscribe to add more."))
      .toBeVisible();
    await button("Options for Item 1").click();
    await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
    await expect.element(page.getByRole("textbox", { name: "New item" })).toBeVisible();
  });

  test("keeps the imported icon and colour when renaming an owned list", async () => {
    const client = await returningUser(v4Seed.lists.slice(0, 1));
    await page.getByRole("link", { name: "Groceries" }).click();
    await button("More actions").click();
    await page.getByRole("menuitem", { name: "Edit list" }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Market");
    expect(button("Cart").query()).toBeNull();
    expect(button("Green").query()).toBeNull();
    await button("Save").click();
    await expect
      .poll(async () => (await client.listLists())[0])
      .toMatchObject({
        name: "Market",
        icon: "cart",
        color: "green",
      });
  });

  test("deleting the last imported list still opens Lists and starts new lists by name", async () => {
    await returningUser(v4Seed.lists.slice(0, 1));
    await page.getByRole("link", { name: "Groceries" }).click();
    await button("More actions").click();
    await page.getByRole("menuitem", { name: "Delete list" }).click();
    await button("Delete").click();
    await expect.element(page.getByText("No lists yet. Make your first one.")).toBeVisible();
    await button("New list").first().click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("New garden");
    expect(button("Cart").query()).toBeNull();
    expect(button("Green").query()).toBeNull();
    await button("Create").click();
    await expect.element(page.getByRole("textbox", { name: "New item" })).toBeVisible();
  });
});
