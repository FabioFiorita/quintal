import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

describe("the item panel beside the list", () => {
  const { state, open } = useTestApp(1440);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const notes = () => page.getByRole("textbox", { name: "Notes", exact: true });
  const itemName = () => page.getByRole("textbox", { name: "Item name", exact: true });
  const question = (name = "Discard changes?") => page.getByRole("alertdialog", { name });
  const answer = (name: string) => question().getByRole("button", { name }).click();

  async function openGroceries(locale: "en" | "pt-BR" = "en") {
    const client = open("/", {
      locale,
      lists: [
        { name: "Groceries", kind: "simple", items: [{ name: "Eggs" }, { name: "Milk" }] },
        { name: "Trip", kind: "simple", items: [{ name: "Passport" }] },
      ],
    });
    const listId = (await client.listLists()).find((list) => list.name === "Groceries")?.id ?? "";
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    return { client, listId, path: () => state.router.router.state.location.pathname };
  }

  test("asks before another item takes the place of what was typed", async () => {
    const { client, listId } = await openGroceries();
    await button("Edit Eggs").click();
    await notes().fill("Free range");
    await button("Edit Milk").click();
    await answer("Keep editing");
    await expect.element(itemName()).toHaveValue("Eggs");
    await expect.element(notes()).toHaveValue("Free range");

    await button("Edit Milk").click();
    await answer("Discard");
    await expect.element(itemName()).toHaveValue("Milk");
    await expect.element(question()).not.toBeInTheDocument();
    expect((await client.getList(listId)).items.map((item) => item.notes)).toEqual(["", ""]);
  });

  test("goes straight to another item when nothing changed or it was saved", async () => {
    const { client, listId } = await openGroceries();
    await button("Edit Eggs").click();
    await button("Edit Milk").click();
    await expect.element(itemName()).toHaveValue("Milk");
    await notes().fill("Two bottles");
    await button("Save").click();
    await expect.element(notes()).not.toBeInTheDocument();
    await button("Edit Eggs").click();
    await expect.element(itemName()).toHaveValue("Eggs");
    expect(question().query()).toBeNull();
    expect((await client.getList(listId)).items[1]?.notes).toBe("Two bottles");
  });

  test("asks before another list opens, then opens it", async () => {
    const { listId, path } = await openGroceries();
    await button("Edit Eggs").click();
    await notes().fill("Free range");
    const trip = page.getByRole("link", { name: /^Trip/ });
    await trip.click();
    await answer("Keep editing");
    await expect.element(question()).not.toBeInTheDocument();
    expect(path()).toBe(`/lists/${listId}`);
    await expect.element(notes()).toHaveValue("Free range");
    await trip.click();
    await answer("Discard");
    await expect.element(button("Edit Passport")).toBeVisible();
    await expect.element(question()).not.toBeInTheDocument();
    expect(path()).not.toBe(`/lists/${listId}`);
  });

  test("an item picked in the search takes the open one's place, asking first when it was edited", async () => {
    const { client, listId } = await openGroceries();
    const milk = (await client.getList(listId)).items[1]?.id ?? "";
    const pickMilk = () =>
      state.router.router.navigate({
        to: "/lists/$listId",
        params: { listId },
        search: { item: milk },
      });
    await button("Edit Eggs").click();
    await notes().fill("Free range");
    void pickMilk();
    await answer("Keep editing");
    await expect.element(notes()).toHaveValue("Free range");
    void pickMilk();
    await answer("Discard");
    await expect.element(itemName()).toHaveValue("Milk");
    await button("Edit Eggs").click();
    await expect.element(itemName()).toHaveValue("Eggs");
    await button("Close").click();
    await expect.element(itemName()).not.toBeInTheDocument();
  });

  test("an item picked in the search again after another was opened by hand opens again", async () => {
    const { client, listId } = await openGroceries();
    const milk = (await client.getList(listId)).items[1]?.id ?? "";
    const pickMilk = () =>
      state.router.router.navigate({
        to: "/lists/$listId",
        params: { listId },
        search: { item: milk },
      });
    await pickMilk();
    await expect.element(itemName()).toHaveValue("Milk");
    await button("Edit Eggs").click();
    await expect.element(itemName()).toHaveValue("Eggs");
    await pickMilk();
    await expect.element(itemName()).toHaveValue("Milk");
  });

  test("Discard drops the text even when the same item stays open", async () => {
    const { client, listId } = await openGroceries();
    const eggs = (await client.getList(listId)).items[0]?.id ?? "";
    await button("Edit Eggs").click();
    await notes().fill("Free range");
    void state.router.router.navigate({
      to: "/lists/$listId",
      params: { listId },
      search: { item: eggs },
    });
    await answer("Discard");
    await expect.element(notes()).toHaveValue("");
    await notes().fill("Large");
    await button("Close").click();
    await expect.element(question()).toBeVisible();
  });

  test("a name typed in the list waits for the answer, then takes the place of the one open", async () => {
    await openGroceries();
    const quickAdd = page.getByRole("textbox", { name: "New item" });
    await quickAdd.fill("Bread");
    await quickAdd.click();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await expect.element(itemName()).toHaveValue("Bread");
    await expect.element(quickAdd).toHaveValue("");
    await quickAdd.fill("Cheese");
    await quickAdd.click();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await answer("Keep editing");
    await expect.element(quickAdd).toHaveValue("Cheese");
    await expect.element(itemName()).toHaveValue("Bread");
    await quickAdd.click();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await answer("Discard");
    await expect.element(itemName()).toHaveValue("Cheese");
    await expect.element(quickAdd).toHaveValue("");
  });

  test("a name typed in the list fills the empty new item that is already open", async () => {
    await openGroceries();
    const quickAdd = page.getByRole("textbox", { name: "New item" });
    await quickAdd.click();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await expect.element(itemName()).toHaveValue("");
    await quickAdd.fill("Bread");
    await quickAdd.click();
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await expect.element(itemName()).toHaveValue("Bread");
  });

  test("a save that ends late leaves the next item open", async () => {
    const { client, listId } = await openGroceries();
    const save = client.holdNext("updateItem");
    await button("Edit Eggs").click();
    await notes().fill("Free range");
    await button("Save").click();
    await button("Edit Milk").click();
    await expect.element(itemName()).toHaveValue("Milk");
    await notes().fill("Two bottles");
    save();
    await expect
      .poll(async () => (await client.getList(listId)).items.map((item) => item.notes))
      .toEqual(["Free range", ""]);
    await expect.poll(() => state.router.router.options.context.queryClient.isMutating()).toBe(0);
    await expect.element(notes()).toHaveValue("Two bottles");
  });

  test("Keep editing after duplicating a list with files leaves the page usable", async () => {
    const { client, listId, path } = await openGroceries();
    const eggs = (await client.getList(listId)).items[0]?.id ?? "";
    const file = new File(["12"], "receipt.txt", { type: "text/plain" });
    await client.addAttachment(listId, eggs, { id: client.newId(), name: file.name, file });
    await state.router.router.options.context.queryClient.invalidateQueries();
    await button("Edit Eggs").click();
    await expect.element(page.getByText("receipt.txt")).toBeVisible();
    await notes().fill("Free range");
    await button("More actions").click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Duplicate list" }).click();
    await answer("Keep editing");
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    await expect.element(notes()).toHaveValue("Free range");
    expect(path()).toBe(`/lists/${listId}`);
  });

  test("signing out doesn't stop to ask", async () => {
    const { path } = await openGroceries();
    await button("Edit Eggs").click();
    await notes().fill("Free range");
    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect.poll(path).toBe("/welcome");
    expect(question().query()).toBeNull();
  });

  test("asks in Portuguese", async () => {
    await openGroceries("pt-BR");
    await button("Editar Eggs").click();
    await page.getByRole("textbox", { name: "Notas", exact: true }).fill("Caipira");
    await button("Editar Milk").click();
    const asked = question("Descartar alterações?");
    await expect.element(asked.getByText("Suas alterações ainda não foram salvas.")).toBeVisible();
    await expect.element(asked.getByRole("button", { name: "Continuar editando" })).toBeVisible();
    await expect.element(asked.getByRole("button", { name: "Descartar" })).toBeVisible();
  });
});
