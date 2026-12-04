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
});
