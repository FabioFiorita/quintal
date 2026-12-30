import type { ListSeed, TastikSandbox } from "@tastik/client/sandbox";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe("acting on several items", () => {
  const { state, open } = useTestApp(1280);
  const alert = () => page.getByRole("alertdialog");
  const select = (name: string) =>
    page.getByRole("checkbox", { name: `Select ${name}`, exact: true }).click();
  const listAction = async (name: string) => {
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name }).click();
  };

  async function openList(
    lists: ListSeed[],
    prepare?: (client: TastikSandbox, listId: string) => Promise<unknown>,
  ) {
    const client = await open("/", { lists });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    await prepare?.(client, listId);
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    const items = async () => (await client.getList(listId)).items;
    return { client, listId, items };
  }

  test("completes two selected items, then deletes them after a confirmation", async () => {
    const { items } = await openList([
      {
        name: "Errands",
        kind: "simple",
        items: [{ name: "Post" }, { name: "Bank" }, { name: "Gym" }],
      },
    ]);
    await listAction("Select items");
    await select("Post");
    await select("Bank");
    await expect.element(page.getByText("Selected: 2")).toBeVisible();
    await page.getByRole("button", { name: "Complete", exact: true }).click();
    await expect
      .poll(async () =>
        (await items()).map((item) => [item.name, item.kind !== "kanban" && item.done]),
      )
      .toEqual([
        ["Post", true],
        ["Bank", true],
        ["Gym", false],
      ]);
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.element(alert().getByText("Selected: 2. They're gone for good.")).toBeVisible();
    await alert().getByRole("button", { name: "Delete" }).click();
    await expect.poll(async () => (await items()).map((item) => item.name)).toEqual(["Gym"]);
    await expect.element(page.getByText("Selected: 0")).toBeVisible();
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect.element(page.getByRole("checkbox", { name: "Gym", exact: true })).toBeVisible();
  });

  test("a selected item that gets hidden isn't deleted with the others", async () => {
    const { client, listId, items } = await openList([
      { name: "Errands", kind: "simple", items: [{ name: "Post" }, { name: "Bank" }] },
    ]);
    await client.updateListPreferences(listId, { showCompleted: false });
    await state.router.router.invalidate();
    await listAction("Select items");
    await select("Post");
    await select("Bank");
    await page.getByRole("button", { name: "Complete", exact: true }).click();
    await expect.element(page.getByText("Selected: 0")).toBeVisible();
    expect(await items()).toHaveLength(2);
  });

  test("says the files stay with the originals before duplicating a selection that has some", async () => {
    const { items } = await openList(
      [{ name: "Side project", kind: "simple", items: [{ name: "Landing" }, { name: "Logo" }] }],
      async (client, listId) => {
        const [landing] = (await client.getList(listId)).items;
        await client.addAttachment(listId, landing?.id ?? "", {
          id: client.newId(),
          name: "brief.txt",
          file: new File(["Hero copy"], "brief.txt", { type: "text/plain" }),
        });
      },
    );
    await listAction("Select items");
    await page.getByRole("button", { name: "Select all" }).click();
    await page.getByRole("button", { name: "Duplicate" }).click();
    const asking = page.getByRole("alertdialog", {
      name: "Duplicate the selected items without their files?",
    });
    await expect.element(asking.getByText("Files stay with the original items.")).toBeVisible();
    await asking.getByRole("button", { name: "Cancel" }).click();
    await expect.element(alert()).not.toBeInTheDocument();
    expect(await items()).toHaveLength(2);
    await page.getByRole("button", { name: "Duplicate" }).click();
    await asking.getByRole("button", { name: "Duplicate" }).click();
    await expect
      .poll(async () => (await items()).map((item) => item.name))
      .toEqual(["Landing", "Landing", "Logo", "Logo"]);
  });

  test("deletes the completed items after a confirmation", async () => {
    const { items } = await openList([
      {
        name: "Trip",
        kind: "simple",
        items: [{ name: "A", done: true }, { name: "B" }, { name: "C", done: true }],
      },
    ]);
    await listAction("Delete completed");
    await alert().getByRole("button", { name: "Cancel" }).click();
    expect(await items()).toHaveLength(3);
    await listAction("Delete completed");
    await alert().getByRole("button", { name: "Delete completed" }).click();
    await expect.poll(async () => (await items()).map((item) => item.name)).toEqual(["B"]);
  });
});
