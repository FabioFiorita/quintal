import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { EditListScreen } from "./screen.tsx";

describe("editing a list on the phone", () => {
  const { show } = useTestScreen();

  test("renaming a list keeps its checkboxes hidden", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <EditListScreen listId={listId} />} />,
      { lists: [{ name: "Trip", kind: "simple", hideCheckboxes: true }] },
    );
    await page.getByRole("textbox", { name: "List name" }).fill("Journey");
    await page.getByRole("button", { name: "Save" }).click();
    await expect
      .poll(() => client.listLists())
      .toMatchObject([{ name: "Journey", hideCheckboxes: true }]);
  });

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
});
