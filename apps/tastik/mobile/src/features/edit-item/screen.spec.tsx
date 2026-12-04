import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestScreen } from "../../testing/screen.tsx";
import { EditItemScreen } from "./screen.tsx";

describe("editing an item on the phone", () => {
  const { show } = useTestScreen();

  test("says a failed save next to Save, not under the name", async () => {
    const ids = { list: "", item: "" };
    function Screen() {
      return <EditItemScreen listId={ids.list} itemId={ids.item} />;
    }
    const { client } = await show(<Screen />, {
      lists: [{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }] }],
      before: async (local) => {
        const [list] = await local.listLists();
        ids.list = list?.id ?? "";
        ids.item = (await local.getList(ids.list)).items[0]?.id ?? "";
      },
    });
    Object.assign(client, {
      updateItem: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    const save = page.getByRole("button", { name: "Save" });
    await save.click();
    const problem = page.getByText("That didn't save. Try again.");
    await expect.element(problem).toBeVisible();
    expect(
      save.element().compareDocumentPosition(problem.element()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
