import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "./screen.tsx";

describe("a list on the phone", () => {
  const { show } = useTestScreen();

  test("a kanban item in a multi list says the stage it moves to", async () => {
    await show(<FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />, {
      lists: [
        { name: "Moving", kind: "multi", items: [{ name: "Pack the books", kind: "kanban" }] },
      ],
    });
    await expect
      .element(page.getByRole("button", { name: "Pack the books: To do. Move to Doing" }))
      .toHaveTextContent("Move to Doing");
  });

  test("a list filtered to one tag doesn't repeat the tag as a heading", async () => {
    const tags = { home: "" };
    function Screen() {
      return (
        <FirstList screen={(listId) => <ListDetailScreen listId={listId} tagId={tags.home} />} />
      );
    }
    await show(<Screen />, {
      lists: [{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }, { name: "Lawn" }] }],
      before: async (local) => {
        const [list] = await local.listLists();
        const listId = list?.id ?? "";
        tags.home = crypto.randomUUID();
        await local.createTag(listId, { id: tags.home, name: "Home" });
        const [dishes] = (await local.getList(listId)).items;
        await local.bulkItems(listId, {
          action: "tag",
          itemIds: [dishes?.id ?? ""],
          tagId: tags.home,
        });
      },
    });
    await expect.element(page.getByText("Dishes")).toBeVisible();
    await expect.element(page.getByText("Lawn")).not.toBeInTheDocument();
    expect(page.getByText("Home", { exact: true }).elements()).toHaveLength(1);
  });

  test("says the files stay with the originals before duplicating a selection that has some", async () => {
    const ids = { list: "" };
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        lists: [
          { name: "Side project", kind: "simple", items: [{ name: "Landing" }, { name: "Logo" }] },
        ],
        before: async (local) => {
          const [list] = await local.listLists();
          ids.list = list?.id ?? "";
          const [landing] = (await local.getList(ids.list)).items;
          await local.addAttachment(ids.list, landing?.id ?? "", {
            id: local.newId(),
            name: "brief.txt",
            file: new Blob(["Hero copy"], { type: "text/plain" }),
          });
        },
      },
    );
    const names = async () => (await client.getList(ids.list)).items.map(({ name }) => name);
    const asking = page.getByRole("alertdialog", {
      name: "Duplicate the selected items without their files?",
    });
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("button", { name: "Select items" }).click();
    await page.getByRole("button", { name: "Select Logo" }).first().click();
    await page.getByRole("button", { name: "Duplicate" }).click();
    await expect.poll(names).toEqual(["Landing", "Logo", "Logo"]);
    expect(asking.query()).toBeNull();
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("button", { name: "Select items" }).click();
    await page.getByRole("button", { name: "Select Landing" }).first().click();
    await page.getByRole("button", { name: "Duplicate" }).click();
    await expect.element(asking.getByText("Files stay with the original items.")).toBeVisible();
    await asking.getByRole("button", { name: "Cancel" }).click();
    expect(await names()).toEqual(["Landing", "Logo", "Logo"]);
    await page.getByRole("button", { name: "Duplicate" }).click();
    await asking.getByRole("button", { name: "Duplicate" }).click();
    await expect.poll(names).toEqual(["Landing", "Landing", "Logo", "Logo"]);
  });
});
