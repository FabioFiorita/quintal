import type { ListSeed } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { openAccountMenu, useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("putting items in your own order at %i pixels", (width) => {
  const { state, open } = useTestApp(width);

  async function openList(lists: ListSeed[], sort?: { by: "manual" | "name"; ascending: boolean }) {
    const client = open("/", { lists });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    if (sort) await client.updateListPreferences(listId, { itemSort: sort });
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    const names = async () => (await client.getList(listId)).items.map((item) => item.name);
    return { client, listId, names };
  }

  const rowNames = () =>
    [...document.querySelectorAll("main section li")].map(
      (row) => row.querySelector("button > span")?.textContent,
    );

  test("moves an item with the keyboard and says where it went", async () => {
    const { names } = await openList([
      {
        name: "Trip",
        kind: "simple",
        items: [{ name: "Tickets" }, { name: "Hotel" }, { name: "Bags" }],
      },
    ]);
    await page.getByRole("button", { name: "Move Bags" }).click();
    await userEvent.keyboard(" ");
    await expect
      .element(page.getByText("Picked up Bags. 3 of 3.", { exact: false }))
      .toBeInTheDocument();
    await userEvent.keyboard("{ArrowUp}{ArrowUp} ");
    await expect.element(page.getByText("Dropped Bags, 1 of 3.")).toBeInTheDocument();
    await expect.poll(names).toEqual(["Bags", "Tickets", "Hotel"]);
    expect(rowNames()).toEqual(["Bags", "Tickets", "Hotel"]);

    await openAccountMenu();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect.element(page.getByText("Every list in one place")).toBeVisible();
    expect(document.body.textContent).not.toContain("Dropped Bags");
  });

  test("keeps the new order in a bottom-first view", async () => {
    const { names } = await openList(
      [
        {
          name: "Trip",
          kind: "simple",
          items: [{ name: "Tickets" }, { name: "Hotel" }, { name: "Bags" }],
        },
      ],
      { by: "manual", ascending: false },
    );
    await expect.poll(rowNames).toEqual(["Bags", "Hotel", "Tickets"]);
    await page.getByRole("button", { name: "Move Tickets" }).click();
    await userEvent.keyboard(" {Home} ");
    await expect.poll(rowNames).toEqual(["Tickets", "Bags", "Hotel"]);
    await expect.poll(names).toEqual(["Hotel", "Bags", "Tickets"]);
  });

  test("offers no handles when the items are sorted by name", async () => {
    await openList(
      [{ name: "Trip", kind: "simple", items: [{ name: "Tickets" }, { name: "Hotel" }] }],
      { by: "name", ascending: true },
    );
    await expect.poll(rowNames).toEqual(["Hotel", "Tickets"]);
    await expect.element(page.getByRole("button", { name: "Move Hotel" })).not.toBeInTheDocument();
  });

  test("speaks Brazilian Portuguese", async () => {
    open("/", {
      locale: "pt-BR",
      lists: [{ name: "Mercado", kind: "simple", items: [{ name: "Leite" }, { name: "Pão" }] }],
    });
    await page.getByRole("link", { name: "Mercado" }).click();
    await page.getByRole("button", { name: "Mover Pão" }).click();
    await userEvent.keyboard(" {ArrowUp} ");
    await expect.element(page.getByText("Pão solto, 1 de 2.")).toBeInTheDocument();
  });
});
