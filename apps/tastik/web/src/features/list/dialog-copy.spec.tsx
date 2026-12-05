import { describe, expect, test } from "vitest";
import { page, userEvent, type Locator } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const words = {
  en: {
    menu: "More actions",
    manageTags: "Manage tags",
    tags: "Tags",
    newTag: "New tag",
    addTag: "Add tag",
    add: "Add",
    delete: "Delete",
    deleteTag: "Delete the tag Dairy",
    share: "Share",
    people: "People on this list",
    close: "Close",
    account: "Your account: you@example.com",
    sidebar: "Show or hide your lists",
    accountItem: "Account",
    accountDialog: "Account",
    security: "Security",
    addName: "Add your name",
    turnOn: "Turn on",
    turnOnFull: "Turn on two-step sign-in",
    newItem: "New item",
    addItem: "Add item",
  },
  "pt-BR": {
    menu: "Mais ações",
    manageTags: "Gerenciar etiquetas",
    tags: "Etiquetas",
    newTag: "Nova etiqueta",
    addTag: "Adicionar etiqueta",
    add: "Adicionar",
    delete: "Apagar",
    deleteTag: "Apagar a etiqueta Dairy",
    share: "Compartilhar",
    people: "Pessoas nesta lista",
    close: "Fechar",
    account: "Sua conta: you@example.com",
    sidebar: "Mostrar ou esconder suas listas",
    accountItem: "Conta",
    accountDialog: "Conta",
    security: "Segurança",
    addName: "Adicionar seu nome",
    turnOn: "Ativar",
    turnOnFull: "Ativar a verificação em duas etapas",
    newItem: "Novo item",
    addItem: "Adicionar item",
  },
} as const;

const visibleLabels = (dialog: Locator) =>
  [...dialog.element().querySelectorAll("button")]
    .map((button) => button.textContent?.trim())
    .filter((label) => label !== "");

describe.each([1280, 390])("dialog wording at %i pixels", (width) => {
  const { state, open } = useTestApp(width);

  async function openList(locale: "en" | "pt-BR") {
    const client = open("/", { locale, lists: [{ name: "Groceries", kind: "simple" }] });
    const [summary] = await client.listLists();
    await state.router.router.navigate({
      to: "/lists/$listId",
      params: { listId: summary?.id ?? "" },
    });
    return client;
  }

  test.each(["en", "pt-BR"] as const)(
    "Manage tags and Share close from the corner only, and tags don't repeat Tag, in %s",
    async (locale) => {
      const w = words[locale];
      await openList(locale);
      await page.getByRole("button", { name: w.menu }).click();
      await page.getByRole("menuitem", { name: w.manageTags }).click();
      const tags = page.getByRole("dialog", { name: w.tags });
      await tags.getByRole("textbox", { name: w.newTag }).fill("Dairy");
      const add = tags.getByRole("button", { name: w.addTag });
      await expect.element(add).toHaveTextContent(w.add);
      await add.click();
      await expect
        .element(tags.getByRole("button", { name: w.deleteTag }))
        .toHaveTextContent(w.delete);
      expect(visibleLabels(tags)).not.toContain(w.close);
      expect(tags.getByRole("button", { name: w.close }).elements()).toHaveLength(1);
      await userEvent.keyboard("{Escape}");
      await expect.element(tags).not.toBeInTheDocument();

      await page.getByRole("button", { name: w.share }).first().click();
      const people = page.getByRole("dialog", { name: w.people });
      await expect.element(people).toBeVisible();
      expect(visibleLabels(people)).not.toContain(w.close);
      expect(people.getByRole("button", { name: w.close }).elements()).toHaveLength(1);
      await people.getByRole("button", { name: w.close }).click();
      await expect.element(people).not.toBeInTheDocument();
      expect(document.documentElement.scrollWidth).toBe(width);
    },
  );

  test.each(["en", "pt-BR"] as const)(
    "Account cards and the new item form keep their buttons short, in %s",
    async (locale) => {
      const w = words[locale];
      await openList(locale);
      if (width < 768) await page.getByRole("button", { name: w.sidebar }).click();
      await page.getByRole("button", { name: w.account }).click();
      await page.getByRole("menuitem", { name: w.accountItem }).click();
      const account = page.getByRole("dialog", { name: w.accountDialog });
      await expect
        .element(account.getByRole("button", { name: w.addName }))
        .toHaveTextContent(w.add);
      await account.getByRole("tab", { name: w.security }).click();
      await expect
        .element(account.getByRole("button", { name: w.turnOnFull }))
        .toHaveTextContent(w.turnOn);
      await userEvent.keyboard("{Escape}");
      await expect.element(account).not.toBeInTheDocument();

      await page.getByRole("textbox", { name: w.newItem }).fill("Milk");
      await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
      await expect.element(page.getByRole("button", { name: w.addItem })).toHaveTextContent(w.add);
    },
  );
});
