import { expect } from "vitest";
import { rejectsWith, type ClientTest } from "./client-testing.ts";

export function searchTests(test: ClientTest) {
  test("searches list names, item names and notes, and tag names", async ({ client }) => {
    const groceries = await client.createList({
      id: client.newId(),
      name: "Groceries",
      kind: "simple",
    });
    const milkRun = await client.createList({
      id: client.newId(),
      name: "Milk run",
      kind: "simple",
    });
    const milk = await client.createItem(groceries.id, {
      id: client.newId(),
      name: "Oat MILK",
      done: true,
    });
    await client.createItem(groceries.id, {
      id: client.newId(),
      name: "Coffee",
      notes: "with milk",
    });
    await client.createItem(groceries.id, { id: client.newId(), name: "Bread" });
    const tag = await client.createTag(milkRun.id, { id: client.newId(), name: "Milkman" });
    const found = await client.search("  milk ");
    expect(found.more).toBe(false);
    expect(
      found.results.map((result) =>
        result.match === "list"
          ? ["list", result.list.name]
          : result.match === "tag"
            ? ["tag", result.list.name, result.tag.name]
            : ["item", result.list.name, result.item.name],
      ),
    ).toEqual(
      expect.arrayContaining([
        ["list", "Milk run"],
        ["tag", "Milk run", tag.name],
        ["item", "Groceries", milk.name],
        ["item", "Groceries", "Coffee"],
      ]),
    );
    expect(found.results).toHaveLength(4);
    await rejectsWith(client.search("mi"), 400, "invalid_input");
  });

  test("a search ignores capitals and Portuguese accents, in what is saved and in what is typed", async ({
    client,
  }) => {
    const list = await client.createList({
      id: client.newId(),
      name: "ÁGUA e pão",
      kind: "simple",
    });
    await client.createItem(list.id, { id: client.newId(), name: "Água com gás" });
    await client.createItem(list.id, {
      id: client.newId(),
      name: "Jarra",
      notes: "Para a água da MAÇÃ",
    });
    await client.createItem(list.id, { id: client.newId(), name: "Avó" });
    await client.createTag(list.id, { id: client.newId(), name: "Águas" });
    for (const typed of ["água", "agua", "ÁGUA", "Agua"]) {
      const { results } = await client.search(typed);
      expect(results.map(({ match }) => match).sort()).toEqual(["item", "item", "list", "tag"]);
    }
    const items = async (typed: string) =>
      (await client.search(typed)).results.map(
        (found) => found.match === "item" && found.item.name,
      );
    expect(await items("maca")).toEqual(["Jarra"]);
    expect(await items("AVÔ")).toEqual(["Avó"]);
  });

  test("matching lists sort alphabetically without regard to capitals or accents", async ({
    client,
  }) => {
    for (const name of ["Zebra list", "apple list", "Água list"]) {
      await client.createList({ id: client.newId(), name, kind: "simple" });
    }
    const { results } = await client.search("list");
    expect(results.map((found) => (found.match === "list" ? found.list.name : ""))).toEqual([
      "Água list",
      "apple list",
      "Zebra list",
    ]);
  });
}
