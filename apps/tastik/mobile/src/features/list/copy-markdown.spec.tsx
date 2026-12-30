import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "./screen.tsx";

const wording = {
  menu: "More actions",
  copy: "Copy as Markdown",
  view: "Sort and show",
  showCompleted: "Show completed items",
  tag: "Tag",
  flat: "420",
  refund: "−18",
  taxi: "30.50",
  total: "402",
} as const;

describe("copying a list as Markdown on the phone", () => {
  const { show } = useTestScreen();

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("a lapsed subscriber copies a list, and it follows Show completed", async () => {
    const copied = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const { client } = await show(
      <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />,
      {
        locale: "en",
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
          await local.lapse();
        },
      },
    );
    expect(await client.subscription()).toMatchObject({ active: false });

    const copy = async () => {
      await page.getByRole("button", { name: wording.menu }).click();
      await page.getByRole("button", { name: wording.copy }).click();
    };

    await copy();
    const rows = [
      "# Trip costs",
      "",
      `- [ ] Flat: ${wording.flat}`,
      `  - ${wording.tag}: Lodging`,
      "  - Two nights",
      "    Pay at check-in",
      "  - https://example.com/flat",
      `- [ ] Museum refund: ${wording.refund}`,
    ];
    const total = ["", `Total: ${wording.total}`];
    await expect
      .poll(() => copied.mock.calls)
      .toEqual([[[...rows, `- [x] Taxi: ${wording.taxi}`, ...total].join("\n")]]);

    await page.getByRole("button", { name: wording.view }).click();
    await page.getByRole("button", { name: wording.showCompleted }).click();
    await expect.element(page.getByText("Taxi")).not.toBeInTheDocument();
    await copy();
    await expect.poll(() => copied.mock.calls[1]).toEqual([[...rows, ...total].join("\n")]);
  });
});
