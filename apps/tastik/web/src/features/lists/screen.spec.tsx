import { TastikApiError } from "@tastik/client";
import { createLocalTastikClient, createLocalTastikWorld } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { dropConnection, useTestApp } from "../../testing.tsx";

describe.each([700, 320])("the lists screen on a phone at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const heading = () => page.getByRole("heading", { level: 1 });
  const name = () => page.getByRole("textbox", { name: "Name", exact: true });
  const create = () => page.getByRole("button", { name: "Create", exact: true });
  const newList = () => page.getByRole("button", { name: "New list" });
  const goHome = async () => {
    await page.getByRole("button", { name: "Show or hide your lists" }).click();
    await page.getByRole("link", { name: "Tastik, your lists" }).click();
  };
  const row = (name: string) => page.getByRole("link", { name, exact: true });
  const names = () =>
    [...document.querySelectorAll("main ul > li a")].map((link) => link.getAttribute("aria-label"));

  test("shows each list with its kind, and its progress once it has items", async () => {
    open("/", {
      lists: [
        {
          name: "Lisbon trip",
          kind: "simple",
          items: [{ name: "Passport", done: true }, { name: "Charger" }],
        },
        { name: "Trip costs", kind: "calculator" },
      ],
    });
    await expect.element(row("Lisbon trip")).toHaveAccessibleDescription("Simple, 1 of 2 done");
    await expect.element(row("Trip costs")).toHaveAccessibleDescription("Calculator");
    await expect.element(page.getByRole("link", { name: "Lisbon trip" })).toBeVisible();
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  const listOfLists = () =>
    document.querySelector<HTMLElement>('section[aria-labelledby="your-lists"] > ul')!;
  const headerBottom = () => document.querySelector("main header")!.getBoundingClientRect().bottom;

  test("draws one line under the header above the first list", async () => {
    open("/", { lists: [{ name: "Groceries", kind: "simple" }] });
    await expect.element(row("Groceries")).toBeVisible();
    expect(getComputedStyle(listOfLists()).borderTopWidth).toBe("0px");
    await expect
      .poll(() => listOfLists().getBoundingClientRect().top)
      .toBeCloseTo(headerBottom(), 0);
  });

  test("separates the lists from the invitations above them with one line", async () => {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const party = await ana.createList({ id: ana.newId(), name: "Party", kind: "simple" });
    await ana.invite(party.id, { email: "bea@example.com" });
    const bea = open("/", { world, account: "bea@example.com", name: "Bea" });
    await bea.createList({ id: bea.newId(), name: "Camping", kind: "simple" });
    await expect.element(page.getByRole("heading", { name: "Invitations" })).toBeVisible();
    await expect.element(row("Camping")).toBeVisible();
    expect(getComputedStyle(listOfLists()).borderTopWidth).toBe("1px");
    expect(listOfLists().getBoundingClientRect().top).toBeGreaterThan(
      page.getByRole("heading", { name: "Invitations" }).element().getBoundingClientRect().bottom,
    );
  });

  test("keeps a long name on the row's full width, with the kind, sharing and progress on the line below it", async () => {
    const world = createLocalTastikWorld();
    const client = open("/", {
      world,
      locale: "pt-BR",
      lists: [
        {
          name: "Viagem a Lisboa e Porto com a família toda no fim de setembro",
          kind: "stepper",
          items: [1, 2, 3, 4, 5, 6].map((n) => ({ name: `Item ${n}` })),
        },
      ],
    });
    const [list] = await client.listLists();
    await client.invite(list?.id ?? "", { email: "ana@example.com" });
    await page.viewport(width, 800);
    const listRow = row("Viagem a Lisboa e Porto com a família toda no fim de setembro");
    await expect
      .element(listRow)
      .toHaveAccessibleDescription("Contador, Compartilhada, Progresso: 0 de 6");
    const box = (text: string) =>
      listRow.getByText(text, { exact: true }).element().getBoundingClientRect();
    const name = listRow
      .getByText("Viagem a Lisboa e Porto com a família toda no fim de setembro", { exact: true })
      .element();
    const title = name.getBoundingClientRect();
    expect(name.scrollHeight).toBeLessThanOrEqual(name.clientHeight);
    const wraps = title.height > 1.5 * Number.parseFloat(getComputedStyle(name).lineHeight);
    expect(wraps).toBe(width < 700);
    const room = name.parentElement!.getBoundingClientRect().width;
    expect(Math.round(wraps ? title.width : room)).toBe(Math.round(room));
    const kind = box("Contador");
    const progress = box("Progresso: 0 de 6");
    const shared = listRow.element().querySelector("svg.lucide-users")!.getBoundingClientRect();
    for (const fact of [kind, shared, progress])
      expect(fact.top).toBeGreaterThanOrEqual(title.bottom);
    expect(progress.top > kind.top).toBe(width < 700);
    expect(listRow.element().textContent).not.toMatch(/[·•|]/);
    expect(document.documentElement.scrollWidth).toBe(width);
  });

  test("sorts the lists and remembers the order for the account", async () => {
    const client = open("/", {
      lists: [
        { name: "Bakery", kind: "simple" },
        { name: "Camping", kind: "simple" },
        { name: "Apples", kind: "simple" },
      ],
    });
    await expect.element(page.getByRole("link", { name: "Bakery" })).toBeVisible();
    await page.getByRole("button", { name: "Sort lists: Date created, Newest first" }).click();
    await page.getByRole("menuitemradio", { name: "Name" }).click();
    await expect.poll(names).toEqual(["Camping", "Bakery", "Apples"]);
    await page.getByRole("menuitemradio", { name: "A to Z" }).click();
    await userEvent.keyboard("{Escape}");
    await expect
      .element(page.getByRole("button", { name: "Sort lists: Name, A to Z" }))
      .toBeVisible();
    await expect.poll(names).toEqual(["Apples", "Bakery", "Camping"]);
    await expect
      .poll(async () => (await client.preferences()).listSort)
      .toEqual({ by: "name", ascending: true });
  });

  test("duplicates a list with its items and their ticks", async () => {
    const client = open("/", {
      lists: [{ name: "Lisbon trip", kind: "simple", items: [{ name: "Passport", done: true }] }],
    });
    await page.getByRole("button", { name: "More for Lisbon trip" }).click();
    await page.getByRole("menuitem", { name: "Duplicate" }).click();
    await expect
      .element(row("Lisbon trip copy"))
      .toHaveAccessibleDescription("Simple, 1 of 1 done");
    expect(page.getByRole("alertdialog").query()).toBeNull();
    expect((await client.listLists()).map((list) => list.name).sort()).toEqual([
      "Lisbon trip",
      "Lisbon trip copy",
    ]);
  });

  async function openListWithFile() {
    const client = open("/", {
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
    const client = open("/", { lists: [{ name: "Old list", kind: "simple" }] });
    await page.getByRole("button", { name: "More for Old list" }).click();
    await page.getByRole("menuitem", { name: "Delete list" }).click();
    await expect.element(page.getByRole("alertdialog", { name: "Delete Old list?" })).toBeVisible();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect.element(page.getByText("No lists yet. Make your first one.")).toBeVisible();
    expect(await client.listLists()).toEqual([]);
  });

  test("reopens the list that was open last, and lets you go back to your lists", async () => {
    let release = () => {};
    const client = open("/", {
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

  test("stays on your lists when the last list is gone", async () => {
    let release = () => {};
    const client = open("/", {
      lists: [{ name: "Packing", kind: "simple" }],
      before: (local) => (release = local.holdNext("preferences")),
    });
    const [packing] = await client.listLists();
    await client.updatePreferences({ lastListId: packing?.id ?? null });
    await client.deleteList(packing?.id ?? "");
    release();
    await expect.element(page.getByText("No lists yet. Make your first one.")).toBeVisible();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("remembers the list you open", async () => {
    const client = open("/", { lists: [{ name: "Packing", kind: "simple" }] });
    await page.getByRole("link", { name: "Packing" }).click();
    await expect.element(heading()).toHaveTextContent("Packing");
    const [packing] = await client.listLists();
    await expect.poll(async () => (await client.preferences()).lastListId).toBe(packing?.id);
  });

  test("says a missing list is gone and leads back to your lists", async () => {
    open("/lists/0b5e4f7e-2b8f-4c38-9d1f-6f1f1d7f0c11");
    await expect.element(heading()).toHaveTextContent("You don't have this list anymore.");
    await page.getByRole("link", { name: "Back to your lists" }).click();
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("shows loading while the lists are on their way", async () => {
    let release = () => {};
    open("/", { before: (client) => (release = client.holdNext("listLists")) });
    await expect.element(page.getByText("Loading your lists…")).toBeVisible();
    release();
    await expect.element(page.getByText("No lists yet. Make your first one.")).toBeVisible();
  });

  test("shows a load failure that recovers when retried", async () => {
    open("/", { before: (client) => client.failNext("listLists", new Error("Offline")) });
    await expect.element(page.getByText("Your lists didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByText("No lists yet. Make your first one.")).toBeVisible();
  });

  test("keeps the lists on screen when the connection drops while they refresh", async () => {
    const client = open("/", { lists: [{ name: "Packing", kind: "simple" }] });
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
    open("/");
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
      { event: "list_created", properties: { kind: "kanban" } },
      { event: "screen_viewed", properties: { screen: "list", locale: "en" } },
    ]);
  });

  test("asks for a name before creating a list", async () => {
    open("/");
    await newList().click();
    await page.getByRole("button", { name: "Name it" }).click();
    await name().fill("   ");
    await create().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Give it a name, up to 120 characters.");
    await expect.element(heading()).toHaveTextContent("Your lists");
  });

  test("explains when there are as many lists as Tastik keeps", async () => {
    const client = open("/");
    client.failNext("createList", new TastikApiError(409, { error: "list_limit_reached" }));
    await newList().click();
    await page.getByRole("button", { name: "Name it" }).click();
    await name().fill("One more");
    await create().click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You have as many lists as Tastik keeps. Delete one to make another.");
  });

  test("speaks Brazilian Portuguese", async () => {
    open("/", { locale: "pt-BR", lists: [{ name: "Mercado", kind: "stepper" }] });
    await expect.element(heading()).toHaveTextContent("Suas listas");
    await expect.element(row("Mercado")).toHaveAccessibleDescription("Contador");
    await expect.element(page.getByRole("button", { name: "Nova lista" })).toBeVisible();
  });
});
