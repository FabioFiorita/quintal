import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { dropConnection, useTestApp } from "../testing.tsx";

const heading = () => page.getByRole("heading", { level: 1 });
const sidebarLists = () => page.getByRole("list", { name: "Your lists" });
const home = () => page.getByRole("link", { name: "Tastik, your lists" });

describe("warming a screen before it opens", () => {
  const { state, open } = useTestApp(1280);
  const lists = [
    { name: "Groceries", kind: "simple" as const, items: [{ name: "Milk" }] },
    { name: "Packing", kind: "simple" as const, items: [{ name: "Passport" }] },
  ];

  async function closedList() {
    await expect.poll(() => heading().query()?.textContent).toMatch(/^(Groceries|Packing)$/);
    const opened = heading().element().textContent;
    const closed = opened === "Groceries" ? lists[1]! : lists[0]!;
    return {
      opened,
      name: closed.name,
      item: page.getByText(closed.items[0]!.name),
      link: sidebarLists().getByRole("link", { name: closed.name }),
    };
  }

  test("pointing at a list loads it, so it opens with its items even without a connection", async () => {
    const client = open("/", { lists });
    const closed = await closedList();
    const read: string[] = [];
    const { getList } = client;
    client.getList = async (listId, signal) => {
      const detail = await getList(listId, signal);
      read.push(detail.name);
      return detail;
    };
    await closed.link.hover();
    await expect.poll(() => read).toContain(closed.name);
    await expect.element(heading()).toHaveTextContent(closed.opened);

    dropConnection(client, ["getList"]);
    await closed.link.click();
    await expect.element(heading()).toHaveTextContent(closed.name);
    await expect.element(closed.item).toBeVisible();
  });

  test("pointing at a list that can't load leaves you where you are, and it loads when opened", async () => {
    const client = open("/", { lists });
    const closed = await closedList();
    const connection = dropConnection(client, ["getList"]);
    await closed.link.hover();
    await expect.poll(() => connection.failures("getList")).toBeGreaterThan(0);
    await expect.element(heading()).toHaveTextContent(closed.opened);
    connection.restore();
    await closed.link.click();
    await expect.element(closed.item).toBeVisible();
    expect(state.errors.read()).toEqual([]);
  });

  test("pointing at your lists doesn't make the starter list, and opening them does", async () => {
    const client = open("/account", { lists });
    await expect.element(heading()).toBeVisible();
    await state.starterList.save({
      id: crypto.randomUUID(),
      name: "Beach trip",
      kind: "simple",
      items: [],
    });
    await home().hover();
    await state.router.router.preloadRoute({ to: "/" });
    expect((await client.listLists()).map(({ name }) => name)).not.toContain("Beach trip");
    expect(await state.starterList.saved()).not.toBeNull();
    await home().click();
    await expect.element(heading()).toHaveTextContent("Beach trip");
  });

  test("opening Tastik reads the last list without waiting for the subscription", async () => {
    const read: string[] = [];
    const answer = Promise.withResolvers<void>();
    open("/", {
      lists,
      before: (client) => {
        const original = { ...client };
        client.preferences = async (...args) => {
          const [last] = await original.listLists();
          return { ...(await original.preferences(...args)), lastListId: last!.id };
        };
        client.getList = (...args) => {
          read.push("list");
          return original.getList(...args);
        };
        client.listLists = (...args) => {
          read.push("lists");
          return original.listLists(...args);
        };
        client.subscription = async (...args) => {
          await answer.promise;
          return original.subscription(...args);
        };
      },
    });
    await expect.poll(() => read).toEqual(expect.arrayContaining(["list", "lists"]));
    expect(heading().query()).toBeNull();
    answer.resolve();
    await expect.poll(() => heading().query()?.textContent).toMatch(/^(Groceries|Packing)$/);
  });
});
