import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "./screen.tsx";

const wording = {
  en: {
    menu: "More actions",
    copy: "Copy as Markdown",
    copied: "Copied",
    view: "Sort and show",
    showCompleted: "Show completed items",
    close: "Close",
    tag: "Tag",
    flat: "420",
    refund: "−18",
    taxi: "30.5",
    total: "402",
  },
  "pt-BR": {
    menu: "Mais ações",
    copy: "Copiar como Markdown",
    copied: "Copiado",
    view: "Ordenar e mostrar",
    showCompleted: "Mostrar itens concluídos",
    close: "Fechar",
    tag: "Etiqueta",
    flat: "420,00",
    refund: "−18,00",
    taxi: "30,50",
    total: "402,00",
  },
} as const;

describe("copying a list as Markdown on the phone", () => {
  const { show } = useTestScreen();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test.each(["en", "pt-BR"] as const)(
    "a lapsed subscriber copies a list in %s, and it follows Show completed",
    async (locale) => {
      const words = wording[locale];
      const copied = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
      const { client } = await show(
        <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
        {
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
          before: async (local) => {
            const [list] = await local.listLists();
            const listId = list?.id ?? "";
            const tagId = local.newId();
            await local.createTag(listId, { id: tagId, name: "Lodging" });
            const [flat] = (await local.getList(listId)).items;
            await local.bulkItems(listId, { action: "tag", itemIds: [flat?.id ?? ""], tagId });
            local.lapse();
          },
        },
      );
      expect(await client.subscription()).toMatchObject({ active: false });

      const copy = async () => {
        await page.getByRole("button", { name: words.menu }).click();
        await page.getByRole("button", { name: words.copy }).click();
        await expect.element(page.getByRole("button", { name: words.copied })).toBeVisible();
        await page.getByRole("button", { name: words.close }).first().click();
      };

      await copy();
      const rows = [
        "# Trip costs",
        "",
        `- [ ] Flat: ${words.flat}`,
        `  - ${words.tag}: Lodging`,
        "  - Two nights",
        "    Pay at check-in",
        "  - https://example.com/flat",
        `- [ ] Museum refund: ${words.refund}`,
      ];
      const total = ["", `Total: ${words.total}`];
      expect(copied.mock.calls).toEqual([
        [[...rows, `- [x] Taxi: ${words.taxi}`, ...total].join("\n")],
      ]);

      await page.getByRole("button", { name: words.view }).click();
      await page.getByRole("switch", { name: words.showCompleted }).click();
      await page.getByRole("button", { name: words.close }).first().click();
      await expect.element(page.getByText("Taxi")).not.toBeInTheDocument();
      await copy();
      expect(copied.mock.calls[1]).toEqual([[...rows, ...total].join("\n")]);
    },
  );
});
