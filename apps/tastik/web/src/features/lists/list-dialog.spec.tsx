import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const words = {
  en: {
    newList: "New list",
    editList: "Edit list",
    menu: "More actions",
    name: "Name",
    kinds: "Kind of list",
    icon: "Icon",
    colour: "Colour",
    create: "Create",
    save: "Save",
    cancel: "Cancel",
    close: "Close",
    stepper: "Stepper",
    cart: "Cart",
    green: "Green",
  },
  "pt-BR": {
    newList: "Nova lista",
    editList: "Editar lista",
    menu: "Mais ações",
    name: "Nome",
    kinds: "Tipo de lista",
    icon: "Ícone",
    colour: "Cor",
    create: "Criar",
    save: "Salvar",
    cancel: "Cancelar",
    close: "Fechar",
    stepper: "Contador",
    cart: "Carrinho",
    green: "Verde",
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
      await expect
        .element(creating.getByRole("textbox", { name: w.name, exact: true }))
        .toHaveFocus();
      await creating.getByRole("textbox", { name: w.name, exact: true }).fill("Pantry");
      await creating.getByRole("radio", { name: w.stepper }).click();
      await creating.getByRole("button", { name: w.cart }).click();
      await creating.getByRole("button", { name: w.green }).click();
      const footer = [...creating.element().querySelectorAll("form button")].slice(-2);
      expect(footer.map((button) => button.textContent)).toEqual([w.cancel, w.create]);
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
      await editing.getByRole("button", { name: w.cancel }).click();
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
