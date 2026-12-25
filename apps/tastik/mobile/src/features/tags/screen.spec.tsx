import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { TagsScreen } from "./screen.tsx";

describe("the tags screen on the phone", () => {
  const { show } = useTestScreen();

  test("renames a tag in a field named for the tag", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <TagsScreen listId={listId} />} />,
      {
        lists: [{ name: "Chores", kind: "simple" }],
        before: async (local) => {
          const [list] = await local.listLists();
          await local.createTag(list?.id ?? "", { id: crypto.randomUUID(), name: "Home" });
        },
      },
    );
    await page.getByRole("button", { name: "Home" }).click();
    await page.getByRole("textbox", { name: "Tag name" }).fill("House");
    await page.getByRole("button", { name: "Save" }).click();
    const [list] = await client.listLists();
    await expect
      .poll(async () => (await client.getList(list?.id ?? "")).tags.map((tag) => tag.name))
      .toEqual(["House"]);
  });

  test("deleting a tag asks first, and Cancel keeps it", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <TagsScreen listId={listId} />} />,
      {
        lists: [{ name: "Chores", kind: "simple" }],
        before: async (local) => {
          const [list] = await local.listLists();
          await local.createTag(list!.id, { id: crypto.randomUUID(), name: "Home" });
        },
      },
    );
    const [list] = await client.listLists();
    const tags = async () => (await client.getList(list!.id)).tags.length;
    await page.getByRole("button", { name: "Home" }).click();
    const asking = page.getByRole("alertdialog");
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await asking.getByRole("button", { name: "Cancel" }).click();
    await expect.element(asking).not.toBeInTheDocument();
    expect(await tags()).toBe(1);
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await asking.getByRole("button", { name: "Delete" }).click();
    await expect.poll(tags).toBe(0);
  });

  test("adds a tag from one row, its field named by a placeholder and its button an arrow", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <TagsScreen listId={listId} />} />,
      { lists: [{ name: "Chores", kind: "simple" }] },
    );
    const field = page.getByRole("textbox", { name: "New tag" });
    await expect.element(field).toHaveAttribute("placeholder", "New tag");
    expect(page.getByText("New tag").query()).toBeNull();
    expect(page.getByText("Add tag").query()).toBeNull();
    await field.fill("Garden");
    await page.getByRole("button", { name: "Add tag" }).click();
    await expect.element(page.getByRole("button", { name: "Garden" })).toBeVisible();
    await expect.element(field).toHaveValue("");
    const [list] = await client.listLists();
    expect((await client.getList(list?.id ?? "")).tags.map((tag) => tag.name)).toEqual(["Garden"]);
  });
});
