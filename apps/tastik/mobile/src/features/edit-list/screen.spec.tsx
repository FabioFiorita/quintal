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

  const brief = () => new Blob(["Hero copy"], { type: "text/plain" });

  async function showWithFile() {
    const shown = await show(
      <FirstList screen={(listId) => <EditListScreen listId={listId} />} />,
      {
        lists: [{ name: "Side project", kind: "simple", items: [{ name: "Landing page" }] }],
        before: async (local) => {
          const [list] = await local.listLists();
          const listId = list?.id ?? "";
          const [item] = (await local.getList(listId)).items;
          await local.addAttachment(listId, item?.id ?? "", {
            id: local.newId(),
            name: "brief.txt",
            file: brief(),
          });
        },
      },
    );
    const names = async () => (await shown.client.listLists()).map(({ name }) => name).sort();
    return { ...shown, names };
  }

  const asking = () =>
    page.getByRole("alertdialog", { name: "Duplicate Side project with its files?" });

  test("duplicates a list without files straight away", async () => {
    const { client } = await show(
      <FirstList screen={(listId) => <EditListScreen listId={listId} />} />,
      { lists: [{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }] }] },
    );
    await page.getByRole("button", { name: "Duplicate list" }).click();
    await expect
      .poll(async () => (await client.listLists()).map(({ name }) => name).sort())
      .toEqual(["Chores", "Chores copy"]);
    expect(page.getByRole("alertdialog").query()).toBeNull();
  });

  test("asks before duplicating a list with files, and Cancel keeps it as it was", async () => {
    const { names } = await showWithFile();
    await page.getByRole("button", { name: "Duplicate list" }).click();
    await expect.element(asking().getByText("The copied files use your storage.")).toBeVisible();
    await asking().getByRole("button", { name: "Cancel" }).click();
    await expect.element(asking()).not.toBeInTheDocument();
    expect(await names()).toEqual(["Side project"]);
  });

  test("duplicates a list with its files once confirmed", async () => {
    const { client, names } = await showWithFile();
    await page.getByRole("button", { name: "Duplicate list" }).click();
    await asking().getByRole("button", { name: "Duplicate list" }).click();
    await expect.poll(names).toEqual(["Side project", "Side project copy"]);
    const copy = (await client.listLists()).find(({ name }) => name === "Side project copy");
    const { attachments } = await client.getList(copy?.id ?? "");
    expect(attachments.map(({ name }) => name)).toEqual(["brief.txt"]);
  });
});
