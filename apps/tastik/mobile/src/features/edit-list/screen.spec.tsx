import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { EditListScreen } from "./screen.tsx";

describe("editing a list on the phone", () => {
  const { show } = useTestScreen();

  test("says a failed save next to Save, not under the name", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <EditListScreen listId={listId} />} />,
      { lists: [{ name: "Chores", kind: "simple" }] },
    );
    Object.assign(client, {
      updateList: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    await page.getByRole("textbox", { name: "List name" }).fill("House");
    const save = page.getByRole("button", { name: "Save" });
    await save.click();
    const problem = page.getByText("That didn't save. Try again.");
    await expect.element(problem).toBeVisible();
    expect(
      save.element().compareDocumentPosition(problem.element()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("keeps to the list's settings, with tags, Duplicate and Delete in the list menu", async () => {
    await show(<FirstList screen={(listId) => <EditListScreen listId={listId} />} />, {
      lists: [{ name: "Chores", kind: "simple" }],
    });
    await expect.element(page.getByRole("button", { name: "Save" })).toBeVisible();
    for (const name of ["Manage tags", "Duplicate list", "Delete list"]) {
      expect(page.getByRole("button", { name }).elements()).toEqual([]);
    }
  });
});
