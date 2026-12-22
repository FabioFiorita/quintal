import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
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
