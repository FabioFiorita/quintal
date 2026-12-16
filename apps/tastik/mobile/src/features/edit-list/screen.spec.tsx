import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { EditListScreen } from "./screen.tsx";

describe("editing a list on the phone", () => {
  const { show } = useTestScreen();

  test("keeps a newer list kind when saving only the name", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <EditListScreen listId={listId} />} />,
      { lists: [{ name: "Trip", kind: "simple", items: [{ name: "Train" }] }] },
    );
    const id = (await client.listLists())[0]!.id;
    await page.getByRole("textbox", { name: "List name" }).fill("Journey");
    await client.updateList(id, { kind: "calculator", showTotal: true });
    await page.getByTestId("keyboard-sticky").getByRole("button", { name: "Save" }).click();
    await expect.poll(async () => (await client.getList(id)).name).toBe("Journey");
    expect(await client.getList(id)).toMatchObject({ kind: "calculator", showTotal: true });
  });

  test("says a failed save at the end of the form, above the pinned Save, not under the name", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <EditListScreen listId={listId} />} />,
      { lists: [{ name: "Chores", kind: "simple" }] },
    );
    Object.assign(client, {
      updateList: async () => {
        throw new TypeError("Failed to fetch");
      },
    });
    const name = page.getByRole("textbox", { name: "List name" });
    await name.fill("House");
    await page.getByTestId("keyboard-sticky").getByRole("button", { name: "Save" }).click();
    const problem = page.getByText("That didn't save. Try again.");
    await expect.element(problem).toBeVisible();
    const lastField = page.getByRole("switch", { name: "Hide checkboxes" });
    expect(
      lastField.element().compareDocumentPosition(problem.element()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  test("offers the same settings as New list, each only for the kinds it means something for", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <EditListScreen listId={listId} />} />,
      { lists: [{ name: "Chores", kind: "simple" }] },
    );
    const hide = page.getByRole("switch", { name: "Hide checkboxes" });
    const total = page.getByRole("switch", { name: "Show the total" });
    await expect.element(hide).toBeVisible();
    expect(total.elements()).toEqual([]);
    await page.getByLabelText("Kanban", { exact: true }).click();
    await expect.element(hide).not.toBeInTheDocument();
    await page.getByLabelText("Calculator", { exact: true }).click();
    await expect.element(total).not.toBeChecked();
    await total.click();
    await page.getByRole("button", { name: "Save" }).click();
    await expect
      .poll(async () => (await client.listLists())[0])
      .toMatchObject({ kind: "calculator", showTotal: true });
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
