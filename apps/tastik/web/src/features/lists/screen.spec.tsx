import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { dropConnection, useTestApp } from "../../testing.tsx";

describe("the lists screen on a phone", () => {
  const { state, open } = useTestApp(320);
  const heading = () => page.getByRole("heading", { level: 1 });
  const name = () => page.getByRole("textbox", { name: "Name", exact: true });
  const create = () => page.getByRole("button", { name: "Create", exact: true });
  const newList = () => page.getByRole("button", { name: "New list" });
  const goHome = async () => {
    await page.getByRole("button", { name: "Show or hide your lists" }).click();
    await page.getByRole("link", { name: "Tastik, your lists" }).click();
  };
  const row = (name: string) => page.getByRole("link", { name, exact: true });

  async function openListWithFile() {
    const client = await open("/", {
      lists: [{ name: "Side project", kind: "simple", items: [{ name: "Landing page" }] }],
    });
    const [list] = await client.listLists();
    const listId = list?.id ?? "";
    const [item] = (await client.getList(listId)).items;
    await client.addAttachment(listId, item?.id ?? "", {
      id: client.newId(),
      name: "brief.txt",
      file: new File(["Hero copy"], "brief.txt", { type: "text/plain" }),
    });
    await page.getByRole("button", { name: "More for Side project" }).click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    const asking = page.getByRole("alertdialog", {
      name: "Duplicate Side project with its files?",
    });
    await expect.element(asking.getByText("The copied files use your storage.")).toBeVisible();
    const names = async () => (await client.listLists()).map(({ name }) => name).sort();
    return { client, asking, names };
  }

  test("asks before duplicating a list with files, and Cancel keeps it as it was", async () => {
    const { asking, names } = await openListWithFile();
    await asking.getByRole("button", { name: "Cancel" }).click();
    await expect.element(asking).not.toBeInTheDocument();
    expect(await names()).toEqual(["Side project"]);
    await row("Side project").click();
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    await expect.element(asking).toBeVisible();
  });

  test("sorts the lists by name in the direction chosen, and the account remembers it", async () => {
    const client = await open("/", {
      lists: ["Bakery", "Camping", "Apples"].map((name) => ({ name, kind: "simple" as const })),
    });
    const shown = () =>
      page
        .getByRole("link", { name: /^(Apples|Bakery|Camping)$/ })
        .elements()
        .map((link) => link.getAttribute("aria-label") ?? link.textContent);
    await page.getByRole("button", { name: "Sort lists: Date created, Newest first" }).click();
    await page.getByRole("menuitemradio", { name: "Name" }).click();
    await expect.poll(shown).toEqual(["Camping", "Bakery", "Apples"]);
    await page.getByRole("menuitemradio", { name: "A to Z" }).click();
    await expect.poll(shown).toEqual(["Apples", "Bakery", "Camping"]);
    await expect
      .poll(async () => (await client.preferences()).listSort)
      .toEqual({ by: "name", ascending: true });
  });

  test("duplicates a list with its files once confirmed", async () => {
    const { client, asking, names } = await openListWithFile();
    await asking.getByRole("button", { name: "Duplicate list" }).click();
    await expect.element(row("Side project copy")).toBeVisible();
    expect(await names()).toEqual(["Side project", "Side project copy"]);
    const copy = (await client.listLists()).find(({ name }) => name === "Side project copy");
    const { attachments } = await client.getList(copy?.id ?? "");
    expect(attachments.map(({ name }) => name)).toEqual(["brief.txt"]);
  });

  test("deletes a list from its menu after asking", async () => {
    const client = await open("/", { lists: [{ name: "Old list", kind: "simple" }] });
    await page.getByRole("button", { name: "More for Old list" }).click();
    await page.getByRole("menuitem", { name: "Delete list" }).click();
    await expect.element(page.getByRole("alertdialog", { name: "Delete Old list?" })).toBeVisible();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.element(page.getByText("No lists yet")).toBeVisible();
    expect(await client.listLists()).toEqual([]);
  });

  test("reopens the list that was open last, and lets you go back to your lists", async () => {
    let release = () => {};
    const client = await open("/", {
      lists: [{ name: "Packing", kind: "simple" }],
      before: (local) => (release = local.holdNext("preferences")),
    });
    const [packing] = await client.listLists();
    await client.updatePreferences({ lastListId: packing?.id ?? null });
    release();
    await expect.element(heading()).toHaveTextContent("Packing");
    await goHome();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("shows a load failure that recovers when retried", async () => {
    await open("/", { before: (client) => client.failNext("listLists", new Error("Offline")) });
    await expect.element(page.getByText("Your lists didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("No lists yet")).toBeVisible();
  });

  test("keeps the lists on screen when the connection drops while they refresh", async () => {
    const client = await open("/", { lists: [{ name: "Packing", kind: "simple" }] });
    await page.getByRole("link", { name: /Packing/ }).click();
    await expect.element(heading()).toHaveTextContent("Packing");
    const connection = dropConnection(client, ["listLists"]);
    await goHome();
    await expect.poll(() => connection.failures("listLists")).toBeGreaterThan(0);
    await expect.element(heading()).toHaveTextContent("Your lists");
    await expect.element(page.getByRole("link", { name: /Packing/ })).toBeVisible();
    await expect.element(page.getByText("Your lists didn't load.")).not.toBeInTheDocument();
  });

  test("creates a list of the chosen kind and opens it", async () => {
    await open("/");
    await newList().click();
    await page.getByRole("button", { name: "Name it" }).click();
    await name().fill("Kitchen");
    await page.getByRole("radio", { name: "Kanban" }).click();
    await create().click();
    await expect.element(heading()).toHaveTextContent("Kitchen");
    await expect.element(page.getByText("0 of 0 done")).not.toBeInTheDocument();
    await page.getByRole("textbox", { name: "New item" }).fill("Order the sink");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("heading", { name: "Doing", level: 3 })).toBeVisible();
    expect(state.analytics.read()).toEqual([
      { event: "screen_viewed", properties: { screen: "lists", locale: "en" } },
      { event: "list_created", properties: { kind: "kanban", created_via: "manual" } },
      { event: "screen_viewed", properties: { screen: "list", locale: "en" } },
    ]);
  });
});
