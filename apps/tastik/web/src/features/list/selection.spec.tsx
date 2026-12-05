import type { ListSeed } from "@tastik/client/local";
import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

describe.each([1280, 320])("acting on several items at %i pixels", (width) => {
  const { state, open } = useTestApp(width);
  const alert = () => page.getByRole("alertdialog");
  const select = (name: string) =>
    page.getByRole("checkbox", { name: `Select ${name}`, exact: true }).click();
  const listAction = async (name: string) => {
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name }).click();
  };

  async function openList(
    lists: ListSeed[],
    prepare?: (client: ReturnType<typeof open>, listId: string) => Promise<unknown>,
  ) {
    const client = open("/", { lists });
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

  test.each([
    {
      locale: "en",
      more: "More actions",
      select: "Select items",
      count: "Selected: 0",
      done: "Done",
    },
    {
      locale: "pt-BR",
      more: "Mais ações",
      select: "Selecionar itens",
      count: "Selecionados: 0",
      done: "Pronto",
    },
  ] as const)("keeps Done on the count's row in $locale", async ({ locale, ...label }) => {
    const client = open("/", {
      locale,
      lists: [{ name: "Errands", kind: "simple", items: [{ name: "Post" }] }],
    });
    const [summary] = await client.listLists();
    await state.router.router.navigate({
      to: "/lists/$listId",
      params: { listId: summary?.id ?? "" },
    });
    await page.getByRole("button", { name: label.more }).click();
    await page.getByRole("menuitem", { name: label.select }).click();
    const done = page.getByRole("button", { name: label.done, exact: true });
    await expect.element(done).toBeVisible();
    expect(done.element().getBoundingClientRect().top).toBeLessThan(
      page.getByText(label.count).element().getBoundingClientRect().bottom,
    );
  });

  test.each([
    {
      locale: "en",
      more: "More actions",
      select: "Select items",
      item: "Select Dishes",
      count: "Selected: 1",
    },
    {
      locale: "pt-BR",
      more: "Mais ações",
      select: "Selecionar itens",
      item: "Selecionar Dishes",
      count: "Selecionados: 1",
    },
  ] as const)(
    "in $locale, lines the checkboxes up with the list's edge and keeps every action in the list",
    async ({ locale, ...label }) => {
      const client = open("/", {
        locale,
        lists: [
          { name: "Chores", kind: "simple", items: [{ name: "Dishes" }, { name: "Laundry" }] },
        ],
      });
      const [summary] = await client.listLists();
      const listId = summary?.id ?? "";
      await client.createTag(listId, { id: crypto.randomUUID(), name: "Home" });
      await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
      await page.getByRole("button", { name: label.more }).click();
      await page.getByRole("menuitem", { name: label.select }).click();
      const checkbox = page.getByRole("checkbox", { name: label.item, exact: true });
      await expect.element(checkbox).toBeVisible();
      const list = page.getByRole("region", { name: "Chores" }).element().getBoundingClientRect();
      expect(checkbox.element().getBoundingClientRect().left - list.left).toBe(16);
      const actions = [...document.querySelectorAll("main button")].filter((button) =>
        [
          "Complete",
          "Reopen",
          "Duplicate",
          "Tag",
          "Delete",
          "Concluir",
          "Reabrir",
          "Duplicar",
          "Etiqueta",
          "Apagar",
        ].includes(button.textContent ?? ""),
      );
      expect(actions).toHaveLength(5);
      await checkbox.click();
      const count = page.getByText(label.count).element();
      expect(count.scrollWidth).toBeLessThanOrEqual(count.clientWidth);
      for (const action of actions) {
        const box = action.getBoundingClientRect();
        expect(box.left).toBeGreaterThanOrEqual(list.left + 16);
        expect(box.right).toBeLessThanOrEqual(list.right - 16);
      }
      expect(document.documentElement.scrollWidth).toBe(width);
    },
  );

  test("duplicates and tags the selection, and clears the tag", async () => {
    const homeId = crypto.randomUUID();
    const { items } = await openList(
      [{ name: "Chores", kind: "simple", items: [{ name: "Dishes" }, { name: "Laundry" }] }],
      (client, listId) => client.createTag(listId, { id: homeId, name: "Home" }),
    );
    await listAction("Select items");
    await page.getByRole("button", { name: "Select all" }).click();
    await page.getByRole("button", { name: "Tag", exact: true }).click();
    await page.getByRole("menuitem", { name: "Home" }).click();
    await expect
      .poll(async () => (await items()).map((item) => item.tagId))
      .toEqual([homeId, homeId]);
    await page.getByRole("button", { name: "Tag", exact: true }).click();
    await page.getByRole("menuitem", { name: "Clear tag" }).click();
    await expect.poll(async () => (await items()).map((item) => item.tagId)).toEqual([null, null]);
    await select("Laundry");
    await page.getByRole("button", { name: "Duplicate" }).click();
    await expect
      .poll(async () => (await items()).map((item) => item.name))
      .toEqual(["Dishes", "Dishes", "Laundry"]);
    expect(alert().query()).toBeNull();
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

  test("completes and reopens everything after a confirmation", async () => {
    open("/", {
      lists: [
        { name: "Trip", kind: "simple", items: [{ name: "A" }, { name: "B" }, { name: "C" }] },
      ],
    });
    await page.getByRole("link", { name: "Trip" }).click();
    await listAction("Complete all");
    await expect
      .element(alert().getByRole("heading", { name: "Complete everything in Trip?" }))
      .toBeVisible();
    await alert().getByRole("button", { name: "Complete all" }).click();
    await expect.element(page.getByText("3 of 3 done", { exact: true })).toBeVisible();
    await listAction("Reopen all");
    await alert().getByRole("button", { name: "Reopen all" }).click();
    await expect.element(page.getByText("0 of 3 done", { exact: true })).toBeVisible();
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

  test("reverses every amount, hidden ones included", async () => {
    const { items } = await openList(
      [
        {
          name: "Budget",
          kind: "calculator",
          items: [
            { name: "Rent", amount: 420 },
            { name: "Refund", amount: -12, done: true },
          ],
        },
      ],
      (client, listId) => client.updateListPreferences(listId, { showCompleted: false }),
    );
    await expect.element(page.getByText("Refund")).not.toBeInTheDocument();
    await listAction("Reverse signs");
    await alert().getByRole("button", { name: "Reverse signs" }).click();
    await expect
      .poll(async () =>
        (await items()).map((item) => (item.kind === "calculator" ? item.amount : null)),
      )
      .toEqual([-420, 12]);
  });

  test("moves every card to Done and selects cards on a board", async () => {
    const { items } = await openList([
      { name: "Sprint", kind: "kanban", items: [{ name: "Design" }, { name: "Build" }] },
    ]);
    await listAction("Complete all");
    await alert().getByRole("button", { name: "Complete all" }).click();
    await expect
      .poll(async () => (await items()).map((item) => item.kind === "kanban" && item.stage))
      .toEqual(["done", "done"]);
    await listAction("Select items");
    await select("Build");
    await page.getByRole("button", { name: "Reopen", exact: true }).click();
    await expect
      .poll(async () => (await items()).map((item) => item.kind === "kanban" && item.stage))
      .toEqual(["done", "todo"]);
  });

  test("speaks Brazilian Portuguese", async () => {
    open("/", {
      locale: "pt-BR",
      lists: [{ name: "Mercado", kind: "simple", items: [{ name: "Leite", done: true }] }],
    });
    await page.getByRole("link", { name: "Mercado" }).click();
    await page.getByRole("button", { name: "Mais ações" }).click();
    await page.getByRole("menuitem", { name: "Apagar concluídos" }).click();
    await expect
      .element(alert().getByRole("heading", { name: "Apagar os itens concluídos de Mercado?" }))
      .toBeVisible();
    await alert().getByRole("button", { name: "Cancelar" }).click();
    await page.getByRole("button", { name: "Mais ações" }).click();
    await page.getByRole("menuitem", { name: "Selecionar itens" }).click();
    await page.getByRole("checkbox", { name: "Selecionar Leite" }).click();
    await expect.element(page.getByText("Selecionados: 1")).toBeVisible();
  });
});
