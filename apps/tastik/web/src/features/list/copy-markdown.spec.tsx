import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

const wording = {
  menu: "More actions",
  copy: "Copy as Markdown",
  copied: "Copied",
  showCompleted: "Show completed items",
  view: /^Sort and show:/,
  readOnly: "Your own lists are read-only until you subscribe.",
  tag: "Tag",
} as const;

const amounts = { flat: "420", refund: "−18", taxi: "30.50", total: "402" } as const;

describe("copying a list as Markdown", () => {
  const { state, open } = useTestApp(320);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("a lapsed subscriber copies a list, and it follows Show completed", async () => {
    const copied = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    let releaseSubscription = () => {};
    const client = await open("/", {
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
    await client.lapse();
    releaseSubscription();
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    await expect.element(page.getByText(wording.readOnly)).toBeVisible();

    const copy = async () => {
      await page.getByRole("button", { name: wording.menu }).click();
      await page.getByRole("menuitem", { name: wording.copy }).click();
      await expect.element(page.getByRole("menuitem", { name: wording.copied })).toBeVisible();
      expect(document.documentElement.scrollWidth).toBe(320);
      await userEvent.keyboard("{Escape}");
    };

    await copy();
    const rows = [
      "# Trip costs",
      "",
      `- [ ] Flat: ${amounts.flat}`,
      `  - ${wording.tag}: Lodging`,
      "  - Two nights",
      "    Pay at check-in",
      "  - https://example.com/flat",
      `- [ ] Museum refund: ${amounts.refund}`,
    ];
    const total = ["", `Total: ${amounts.total}`];
    expect(copied.mock.calls).toEqual([
      [[...rows, `- [x] Taxi: ${amounts.taxi}`, ...total].join("\n")],
    ]);

    await page.getByRole("button", { name: wording.view }).click();
    await page.getByRole("menuitemcheckbox", { name: wording.showCompleted }).click();
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByText("Taxi")).not.toBeInTheDocument();
    await copy();
    expect(copied.mock.calls[1]).toEqual([[...rows, ...total].join("\n")]);
    await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent("Trip costs");
  });
});
