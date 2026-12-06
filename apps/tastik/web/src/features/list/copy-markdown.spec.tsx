import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const wording = {
  en: {
    menu: "More actions",
    copy: "Copy as Markdown",
    copied: "Copied",
    showCompleted: "Show completed items",
    view: /^Sort and show:/,
    readOnly: "Your own lists are read-only until you subscribe.",
    tag: "Tag",
  },
  "pt-BR": {
    menu: "Mais ações",
    copy: "Copiar como Markdown",
    copied: "Copiado",
    showCompleted: "Mostrar itens concluídos",
    view: /^Ordenar e mostrar:/,
    readOnly: "Suas próprias listas ficam só para leitura até você assinar.",
    tag: "Etiqueta",
  },
} as const;

const amounts = { en: { taxi: "30.5" }, "pt-BR": { taxi: "30,5" } } as const;

describe.each([1280, 320])("copying a list as Markdown at %i pixels", (width) => {
  const { state, open } = useTestApp(width);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test.each(["en", "pt-BR"] as const)(
    "a lapsed subscriber copies a list in %s, and it follows Show completed",
    async (locale) => {
      const words = wording[locale];
      const copied = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
      let releaseSubscription = () => {};
      const client = open("/", {
        locale,
        lists: [
          {
            name: "Trip costs",
            kind: "calculator",
            items: [
              {
                name: "Flat",
                amount: 420,
                notes: "Two nights\nPay at check-in",
                url: "https://example.com/flat",
              },
              { name: "Museum refund", amount: -18 },
              { name: "Taxi", amount: 30.5, done: true },
            ],
          },
        ],
        before: (local) => {
          releaseSubscription = local.holdNext("subscription");
        },
      });
      const [summary] = await client.listLists();
      const listId = summary?.id ?? "";
      const tagId = client.newId();
      await client.createTag(listId, { id: tagId, name: "Lodging" });
      const [flat] = (await client.getList(listId)).items;
      await client.bulkItems(listId, { action: "tag", itemIds: [flat?.id ?? ""], tagId });
      client.lapse();
      releaseSubscription();
      await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
      await expect.element(page.getByText(words.readOnly)).toBeVisible();

      const copy = async () => {
        await page.getByRole("button", { name: words.menu }).click();
        await page.getByRole("menuitem", { name: words.copy }).click();
        await expect.element(page.getByRole("menuitem", { name: words.copied })).toBeVisible();
        expect(document.documentElement.scrollWidth).toBe(width);
        await userEvent.keyboard("{Escape}");
      };

      await copy();
      const rows = [
        "# Trip costs",
        "",
        "- [ ] Flat: 420",
        `  - ${words.tag}: Lodging`,
        "  - Two nights",
        "    Pay at check-in",
        "  - https://example.com/flat",
        "- [ ] Museum refund: −18",
      ];
      const total = ["", "Total: 402"];
      expect(copied.mock.calls).toEqual([
        [[...rows, `- [x] Taxi: ${amounts[locale].taxi}`, ...total].join("\n")],
      ]);

      await page.getByRole("button", { name: words.view }).click();
      await page.getByRole("menuitemcheckbox", { name: words.showCompleted }).click();
      await userEvent.keyboard("{Escape}");
      await expect.element(page.getByText("Taxi")).not.toBeInTheDocument();
      await copy();
      expect(copied.mock.calls[1]).toEqual([[...rows, ...total].join("\n")]);
      await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Trip costs");
    },
  );
});
