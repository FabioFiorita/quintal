import type { ListSeed } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe("tags", () => {
  const { state, open } = useTestApp(320);
  const dialog = () => page.getByRole("dialog");
  const fromListMenu = async (menu: string, action: string) => {
    await page.getByRole("button", { name: menu }).click();
    await page.getByRole("menuitem", { name: action }).click();
  };
  const filterBy = async (tag: string) => {
    await page.getByRole("button", { name: /^Sort and show:/ }).click();
    await page.getByRole("menuitemradio", { name: tag }).click();
    await userEvent.keyboard("{Escape}");
  };

  async function openList(lists: ListSeed[], tagged: Record<string, string> = {}) {
    const client = open("/", { lists });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    const { items } = await client.getList(listId);
    const tagIds = new Map<string, string>();
    for (const [itemName, tagName] of Object.entries(tagged)) {
      const tagId = tagIds.get(tagName) ?? crypto.randomUUID();
      if (!tagIds.has(tagName)) await client.createTag(listId, { id: tagId, name: tagName });
      tagIds.set(tagName, tagId);
      const item = items.find((entry) => entry.name === itemName);
      await client.bulkItems(listId, { action: "tag", itemIds: [item?.id ?? ""], tagId });
    }
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    const detail = () => client.getList(listId);
    return { client, listId, detail };
  }

  const headings = () =>
    [...document.querySelectorAll("main section h2")].map((heading) => heading.textContent);

  test("a tagged card on a kanban board shows its tag, until the board shows one tag only", async () => {
    await openList(
      [{ name: "Kitchen", kind: "kanban", items: [{ name: "Order the sink" }, { name: "Tiles" }] }],
      { "Order the sink": "Plumber" },
    );
    const card = (name: string) => page.getByRole("listitem").filter({ hasText: name });
    await expect.element(card("Order the sink").getByText("Plumber")).toBeVisible();
    expect(card("Tiles").getByText("Plumber").query()).toBeNull();
    await filterBy("Plumber");
    await expect.element(card("Tiles")).not.toBeInTheDocument();
    await expect.element(card("Order the sink")).toBeVisible();
    expect(card("Order the sink").getByText("Plumber").query()).toBeNull();
  });

  test("creates, refuses a repeated name, renames and deletes a tag", async () => {
    const { detail } = await openList(
      [{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }] }],
      { Dishes: "Home" },
    );
    await fromListMenu("More actions", "Manage tags");
    await dialog().getByRole("textbox", { name: "New tag" }).fill("home");
    await dialog().getByRole("button", { name: "Add tag" }).click();
    await expect.element(dialog().getByText("A tag already uses this name.")).toBeVisible();
    await expect.poll(async () => (await detail()).tags.map((tag) => tag.name)).toEqual(["Home"]);
    await dialog().getByRole("textbox", { name: "New tag" }).fill("Garden");
    await dialog().getByRole("button", { name: "Add tag" }).click();
    await dialog().getByRole("button", { name: "Rename Home" }).click();
    await dialog().getByRole("textbox", { name: "Tag name" }).fill("House");
    await dialog().getByRole("button", { name: "Save" }).click();
    await expect
      .poll(async () => (await detail()).tags.map((tag) => tag.name))
      .toEqual(["Garden", "House"]);
    await dialog().getByRole("button", { name: "Delete the tag House" }).click();
    await expect
      .element(
        page.getByRole("alertdialog").getByText("Its items stay in the list, without a tag."),
      )
      .toBeVisible();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect.poll(async () => (await detail()).tags.map((tag) => tag.name)).toEqual(["Garden"]);
    expect((await detail()).items.map((item) => item.tagId)).toEqual([null]);
  });

  test("a repeated name is marked on the field until it's edited, and stays in the dialog", async () => {
    await openList([{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }] }], {
      Dishes: "Home",
    });
    const taken = page.getByText("A tag already uses this name.");
    const newTag = dialog().getByRole("textbox", { name: "New tag" });
    const addHome = async () => {
      await newTag.fill("home");
      await dialog().getByRole("button", { name: "Add tag" }).click();
      await expect.element(dialog().getByText("A tag already uses this name.")).toBeVisible();
      await expect.element(newTag).toHaveAttribute("aria-invalid", "true");
    };
    await fromListMenu("More actions", "Manage tags");
    await addHome();
    await newTag.fill("Garden");
    await expect.element(taken).not.toBeInTheDocument();
    await expect.element(newTag).not.toHaveAttribute("aria-invalid");

    await addHome();
    await dialog().getByRole("button", { name: "Close" }).click();
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Edit Dishes" })).toBeVisible();
    await expect.element(taken).not.toBeInTheDocument();
  });

  test("refuses a blank tag name, then renames once it is typed", async () => {
    const { detail } = await openList([{ name: "Chores", kind: "simple", items: [] }]);
    await fromListMenu("More actions", "Manage tags");
    await dialog().getByRole("button", { name: "Add tag" }).click();
    await expect
      .element(dialog().getByRole("alert"))
      .toHaveTextContent("Give it a name, up to 120 characters.");
    await dialog().getByRole("textbox", { name: "New tag" }).fill("Home");
    await expect.element(dialog().getByRole("alert")).not.toBeInTheDocument();
    await dialog().getByRole("button", { name: "Add tag" }).click();
    await expect.element(dialog().getByRole("textbox", { name: "New tag" })).toHaveValue("");
    await dialog().getByRole("button", { name: "Rename Home" }).click();
    await dialog().getByRole("textbox", { name: "Tag name" }).fill(" ");
    await dialog().getByRole("button", { name: "Save" }).click();
    await expect
      .element(dialog().getByRole("alert"))
      .toHaveTextContent("Give it a name, up to 120 characters.");
    await expect
      .element(dialog().getByRole("textbox", { name: "Tag name" }))
      .toHaveAttribute("aria-invalid", "true");
    await dialog().getByRole("textbox", { name: "Tag name" }).fill(" House ");
    await expect.element(dialog().getByRole("alert")).not.toBeInTheDocument();
    await dialog().getByRole("button", { name: "Save" }).click();
    await expect.poll(async () => (await detail()).tags.map((tag) => tag.name)).toEqual(["House"]);
  });

  test("groups rows by tag name with untagged items last", async () => {
    await openList(
      [
        {
          name: "Week",
          kind: "simple",
          items: [{ name: "Mow" }, { name: "Call" }, { name: "Nap" }],
        },
      ],
      { Mow: "Yard", Call: "Errands" },
    );
    await expect.element(page.getByRole("region", { name: "Errands" })).toBeVisible();
    expect(headings()).toEqual(["Errands", "Yard", "No tag"]);
    await expect
      .element(
        page.getByRole("region", { name: "No tag" }).getByRole("button", { name: "Edit Nap" }),
      )
      .toBeVisible();
  });

  test("filters by one tag and adds new items with that tag", async () => {
    const { detail } = await openList(
      [{ name: "Week", kind: "simple", items: [{ name: "Mow" }, { name: "Call" }] }],
      { Mow: "Yard" },
    );
    await filterBy("Yard");
    await expect.element(page.getByRole("button", { name: "Edit Call" })).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Edit Mow" })).toBeVisible();
    await page.getByRole("textbox", { name: "New item" }).fill("Rake");
    await userEvent.keyboard("{Enter}");
    const yard = (await detail()).tags[0]?.id;
    await expect
      .poll(async () => (await detail()).items.find((item) => item.name === "Rake")?.tagId)
      .toBe(yard);
    await expect
      .element(page.getByRole("button", { name: /^Sort and show:/ }))
      .toHaveAccessibleName(/Yard$/);
    await filterBy("All items");
    await expect.element(page.getByRole("button", { name: "Edit Call" })).toBeVisible();
  });

  test("says when no item has the chosen tag", async () => {
    await openList(
      [{ name: "Week", kind: "simple", items: [{ name: "Mow", done: true }, { name: "Call" }] }],
      { Mow: "Yard" },
    );
    await page.getByRole("button", { name: /^Sort and show:/ }).click();
    await page.getByRole("menuitemcheckbox", { name: "Show completed items" }).click();
    await page.getByRole("menuitemradio", { name: "Yard" }).click();
    await expect.element(page.getByText("No items with this tag.")).toBeVisible();
  });
});
