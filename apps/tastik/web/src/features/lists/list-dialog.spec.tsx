import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const words = {
  en: {
    newList: "New list",
    byName: "Name it",
    description: "Message",
    editList: "Edit list",
    menu: "More actions",
    name: "Name",
    kinds: "Kind of list",
    icon: "Icon",
    colour: "Color",
    create: "Create",
    save: "Save",
    close: "Close",
    discard: "Discard",
    stepper: "Stepper",
    cart: "Cart",
    green: "Green",
    calculator: "Calculator",
    kanban: "Kanban",
    multi: "Multi",
    hideCheckboxes: "Hide checkboxes",
    showTotal: "Show the total",
  },
  "pt-BR": {
    newList: "Nova lista",
    byName: "Nomear",
    description: "Mensagem",
    editList: "Editar lista",
    menu: "Mais ações",
    name: "Nome",
    kinds: "Tipo de lista",
    icon: "Ícone",
    colour: "Cor",
    create: "Criar",
    save: "Salvar",
    close: "Fechar",
    discard: "Descartar",
    stepper: "Contador",
    cart: "Carrinho",
    green: "Verde",
    calculator: "Calculadora",
    kanban: "Kanban",
    multi: "Misto",
    hideCheckboxes: "Esconder as caixas de marcar",
    showTotal: "Mostrar o total",
  },
} as const;

describe.each([1280, 320])("one list form for New list and Edit list at %i pixels", (width) => {
  const { open } = useTestApp(width);

  test.each(["en", "pt-BR"] as const)(
    "creates a list with its kind, icon and colour, then edits them in the same form, in %s",
    async (locale) => {
      const w = words[locale];
      const client = open("/", { locale });
      await page.getByRole("button", { name: w.newList }).first().click();
      const creating = page.getByRole("dialog", { name: w.newList });
      await expect.element(creating.getByRole("textbox", { name: w.description })).toHaveFocus();
      await creating.getByRole("button", { name: w.byName }).click();
      await creating.getByRole("textbox", { name: w.name, exact: true }).fill("Pantry");
      await creating.getByRole("radio", { name: w.stepper }).click();
      await creating.getByRole("button", { name: w.cart }).click();
      await creating.getByRole("button", { name: w.green }).click();
      const footer = creating.element().querySelector('[data-slot="dialog-footer"]');
      expect(
        [...(footer?.querySelectorAll("button") ?? [])].map((button) => button.textContent),
      ).toEqual([w.create]);
      await expect.element(creating.getByRole("button", { name: w.close })).toBeVisible();
      await creating.getByRole("button", { name: w.create, exact: true }).click();
      await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Pantry");
      const [created] = await client.listLists();
      expect(created).toMatchObject({ kind: "stepper", icon: "cart", color: "green" });

      await page.getByRole("button", { name: w.menu }).click();
      expect(
        [...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent),
      ).not.toContain(locale === "en" ? "Rename" : "Renomear");
      await page.getByRole("menuitem", { name: w.editList }).click();
      const editing = page.getByRole("dialog", { name: w.editList });
      await expect
        .element(editing.getByRole("textbox", { name: w.name, exact: true }))
        .toHaveValue("Pantry");
      await expect.element(editing.getByRole("radio", { name: w.stepper })).toBeChecked();
      await expect
        .element(editing.getByRole("group", { name: w.icon }).getByRole("button", { name: w.cart }))
        .toHaveAttribute("aria-pressed", "true");
      await expect
        .element(
          editing.getByRole("group", { name: w.colour }).getByRole("button", { name: w.green }),
        )
        .toHaveAttribute("aria-pressed", "true");
      expect(
        [...editing.element().querySelectorAll("button")].filter(
          (button) => button.textContent === w.close,
        ),
      ).toEqual([]);

      await editing.getByRole("textbox", { name: w.name, exact: true }).fill("Larder");
      await editing.getByRole("button", { name: w.close }).click();
      await page.getByRole("button", { name: w.discard, exact: true }).click();
      await expect.element(editing).not.toBeInTheDocument();
      expect((await client.listLists())[0]?.name).toBe("Pantry");

      await page.getByRole("button", { name: w.menu }).click();
      await page.getByRole("menuitem", { name: w.editList }).click();
      await page.getByRole("textbox", { name: w.name, exact: true }).fill("Larder");
      await page.getByRole("button", { name: w.save, exact: true }).click();
      await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Larder");
      await expect.poll(async () => (await client.listLists())[0]?.name).toBe("Larder");
      expect(document.documentElement.scrollWidth).toBe(width);
    },
  );
});

describe("the list settings in New list match Edit list", () => {
  const { open } = useTestApp(1280);

  test.each(["en", "pt-BR"] as const)(
    "offers each setting only for the kinds it means something for, and keeps it, in %s",
    async (locale) => {
      const w = words[locale];
      const client = open("/", { locale });
      await page.getByRole("button", { name: w.newList }).first().click();
      const creating = page.getByRole("dialog", { name: w.newList });
      await creating.getByRole("button", { name: w.byName }).click();
      const hide = creating.getByRole("switch", { name: w.hideCheckboxes });
      const total = creating.getByRole("switch", { name: w.showTotal });
      await expect.element(hide).not.toBeChecked();
      await expect.element(total).not.toBeInTheDocument();

      await creating.getByRole("radio", { name: w.kanban }).click();
      await expect.element(hide).not.toBeInTheDocument();
      await expect.element(total).not.toBeInTheDocument();

      await creating.getByRole("radio", { name: w.multi }).click();
      await expect.element(total).not.toBeChecked();
      await creating.getByRole("radio", { name: w.calculator }).click();
      await expect.element(total).toBeChecked();
      await total.click();
      await hide.click();
      await creating.getByRole("textbox", { name: w.name, exact: true }).fill("Trip costs");
      await creating.getByRole("button", { name: w.create, exact: true }).click();
      await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Trip costs");
      expect((await client.listLists())[0]).toMatchObject({
        kind: "calculator",
        hideCheckboxes: true,
        showTotal: false,
      });

      await page.getByRole("button", { name: w.menu }).click();
      await page.getByRole("menuitem", { name: w.editList }).click();
      const editing = page.getByRole("dialog", { name: w.editList });
      await expect.element(editing.getByRole("switch", { name: w.hideCheckboxes })).toBeChecked();
      await expect.element(editing.getByRole("switch", { name: w.showTotal })).not.toBeChecked();
    },
  );

  test("leaves a new list's settings to its kind when nobody touched them", async () => {
    const client = open("/");
    await page.getByRole("button", { name: "New list" }).first().click();
    const creating = page.getByRole("dialog", { name: "New list" });
    await creating.getByRole("button", { name: "Name it" }).click();
    await creating.getByRole("radio", { name: "Calculator" }).click();
    await creating.getByRole("textbox", { name: "Name", exact: true }).fill("Barbecue");
    await creating.getByRole("button", { name: "Create", exact: true }).click();
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Barbecue");
    expect((await client.listLists())[0]).toMatchObject({ hideCheckboxes: false, showTotal: true });
  });
});

describe("the list form's checks", () => {
  const { state, open } = useTestApp(1280);
  const invalidName = {
    en: "Give it a name, up to 120 characters.",
    "pt-BR": "Dê um nome, com até 120 caracteres.",
  } as const;

  test.each(["en", "pt-BR"] as const)(
    "refuses a blank name, clears the reason once typed, and creates the list, in %s",
    async (locale) => {
      const w = words[locale];
      const client = open("/", { locale });
      await page.getByRole("button", { name: w.newList }).first().click();
      const creating = page.getByRole("dialog", { name: w.newList });
      await creating.getByRole("button", { name: w.byName }).click();
      const name = creating.getByRole("textbox", { name: w.name, exact: true });
      await name.fill("   ");
      await creating.getByRole("button", { name: w.create, exact: true }).click();
      await expect.element(creating.getByRole("alert")).toHaveTextContent(invalidName[locale]);
      await expect.element(name).toHaveAttribute("aria-invalid", "true");
      await expect.element(name).toHaveAccessibleDescription(invalidName[locale]);
      expect(await client.listLists()).toEqual([]);

      await name.fill("  Pantry   shelf ");
      await expect.element(creating.getByRole("alert")).not.toBeInTheDocument();
      await expect.element(name).not.toHaveAttribute("aria-invalid");
      await creating.getByRole("button", { name: w.create, exact: true }).click();
      await expect
        .element(page.getByRole("heading", { level: 1 }))
        .toHaveTextContent("Pantry shelf");
      expect((await client.listLists())[0]?.name).toBe("Pantry shelf");
    },
  );

  test("Close asks before losing a typed name or an edit", async () => {
    const client = open("/", { lists: [{ name: "Trip", kind: "simple" }] });
    const answer = (name: string) => page.getByRole("button", { name, exact: true }).click();
    const trip = (await client.listLists())[0]?.id ?? "";
    await page.getByRole("button", { name: "New list" }).first().click();
    const creating = page.getByRole("dialog", { name: "New list" });
    await creating.getByRole("button", { name: "Name it" }).click();
    await creating.getByRole("textbox", { name: "Name", exact: true }).fill("Pantry");
    await creating.getByRole("button", { name: "Close" }).click();
    await answer("Keep editing");
    await expect
      .element(creating.getByRole("textbox", { name: "Name", exact: true }))
      .toHaveValue("Pantry");
    await creating.getByRole("button", { name: "Describe it" }).click();
    await answer("Keep editing");
    await expect
      .element(creating.getByRole("textbox", { name: "Name", exact: true }))
      .toHaveValue("Pantry");
    await creating.getByRole("button", { name: "Close" }).click();
    await answer("Discard");
    await expect.element(creating).not.toBeInTheDocument();
    expect(await client.listLists()).toHaveLength(1);

    await page.getByRole("link", { name: /^Trip/ }).first().click();
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("menuitem", { name: "Edit list" }).click();
    const editing = page.getByRole("dialog", { name: "Edit list" });
    await editing.getByRole("textbox", { name: "Name", exact: true }).fill("Long trip");
    await editing.getByRole("button", { name: "Close" }).click();
    await answer("Discard");
    await expect.element(editing).not.toBeInTheDocument();
    expect((await client.getList(trip)).name).toBe("Trip");
  });

  test("Discard on the way back empties New list, which stays open", async () => {
    const client = open("/", {
      lists: [
        { name: "Trip", kind: "simple" },
        { name: "Chores", kind: "simple" },
      ],
    });
    const { router } = state.router;
    const [first, second] = (await client.listLists()).map((list) => list.id);
    const go = (listId = "") => router.navigate({ to: "/lists/$listId", params: { listId } });
    await go(first);
    await page.getByRole("button", { name: "New list" }).first().click();
    const creating = page.getByRole("dialog", { name: "New list" });
    await creating.getByRole("button", { name: "Name it" }).click();
    const name = creating.getByRole("textbox", { name: "Name", exact: true });
    await name.fill("Pantry");
    void go(second);
    await page.getByRole("button", { name: "Discard", exact: true }).click();
    await expect.poll(() => router.state.location.pathname).toBe(`/lists/${second}`);
    await expect.element(name).toHaveValue("");
  });

  test("starts empty again when New list reopens after a refused name", async () => {
    open("/");
    await page.getByRole("button", { name: "New list" }).first().click();
    const creating = page.getByRole("dialog", { name: "New list" });
    await creating.getByRole("button", { name: "Name it" }).click();
    await creating.getByRole("radio", { name: "Stepper" }).click();
    await creating.getByRole("button", { name: "Create", exact: true }).click();
    await expect.element(creating.getByRole("alert")).toBeVisible();
    await creating.getByRole("button", { name: "Close" }).click();
    await expect.element(creating).not.toBeInTheDocument();

    await page.getByRole("button", { name: "New list" }).first().click();
    await creating.getByRole("button", { name: "Name it" }).click();
    await expect
      .element(creating.getByRole("textbox", { name: "Name", exact: true }))
      .toHaveValue("");
    await expect.element(creating.getByRole("radio", { name: "Simple" })).toBeChecked();
    await expect.element(creating.getByRole("alert")).not.toBeInTheDocument();
  });
});
