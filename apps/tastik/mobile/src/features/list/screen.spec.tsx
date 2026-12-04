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
      .element(page.getByRole("button", { name: "Pack the books: To Do. Move to Doing" }))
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
});
