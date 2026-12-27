import { TastikApiError } from "@tastik/client";
import type { createLocalTastikClient, ListSeed } from "@tastik/client/local";
import { translator } from "@tastik/i18n";
import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { useTestApp } from "../../testing.tsx";

type LocalClient = ReturnType<typeof createLocalTastikClient>;

const maria = "call Maria about the vet, she's at the new clinic on Main Street";
const lamp = "change the kitchen lamp, it's the small screw one";
const chores: ListSeed = {
  name: "Chores",
  kind: "simple",
  items: [{ name: maria }, { name: "Milk" }, { name: lamp }],
};
const answer = {
  items: [
    { item: 1, title: "call Maria", tag: null },
    { item: 2, title: "change the kitchen lamp", tag: null },
  ],
};
const limitReached = new TastikApiError(429, {
  error: "ai_limit_reached",
  resetsAt: "2027-01-01T00:00:00.000Z",
});

describe("Organize", () => {
  const { state, open } = useTestApp(1280);
  const t = translator("en");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dialog = () => page.getByRole("dialog");

  async function openList(
    list: ListSeed,
    before?: (local: LocalClient) => void,
    aiChoice = { enabled: true, consented: true },
  ) {
    const client = open("/", { lists: [list], locale: "en", before, aiChoice });
    const [summary] = await client.listLists();
    const listId = summary?.id ?? "";
    await state.router.router.navigate({ to: "/lists/$listId", params: { listId } });
    const items = async () => (await client.getList(listId)).items;
    const names = async () => (await items()).map((item) => item.name);
    return { client, listId, items, names };
  }

  async function chooseInMenu(menu: string, option: string) {
    await button(menu).click();
    await page.getByRole("menuitem", { name: option, exact: true }).click();
  }

  test("a whole list shows what would change, leaves what is unticked, and Undo brings it back", async () => {
    const { names } = await openList(chores, (local) => local.ai.answer(answer));
    await chooseInMenu(t("bulk.menu"), t("organize.items"));
    await expect.element(dialog().getByText(t("organize.untickToLeave"))).toBeVisible();
    await expect.element(dialog().getByText("Call Maria", { exact: true })).toBeVisible();
    expect(await names()).toEqual([maria, "Milk", lamp]);

    await page
      .getByRole("checkbox", { name: t("bulk.selectItem", { name: "Change the kitchen lamp" }) })
      .click();
    await button(t("organize.applyOne")).click();
    await expect.poll(names).toEqual(["Call Maria", "Milk", lamp]);
    await expect.element(page.getByText(t("organize.doneOne"))).toBeVisible();
    await expect.element(dialog()).not.toBeInTheDocument();

    await button(t("list.undo")).click();
    await expect.poll(names).toEqual([maria, "Milk", lamp]);
    await expect.element(page.getByText(t("organize.doneOne"))).not.toBeInTheDocument();
  });

  test("organizing takes the place of the note about the item just added", async () => {
    const { names } = await openList(chores, (local) => local.ai.answer(answer));
    await page.getByRole("textbox", { name: t("try.newItem"), exact: true }).fill("Bread");
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText(t("list.itemAdded"))).toBeVisible();
    await chooseInMenu(t("bulk.menu"), t("organize.items"));
    await button(t("organize.applyMany", { number: "2" })).click();
    await button(t("list.undo")).click();
    await expect.poll(names).toEqual([maria, "Milk", lamp, "Bread"]);
    await expect.element(page.getByText(t("list.itemAdded"))).not.toBeInTheDocument();
  });

  test("an item's menu organizes only that item, and Leave as it is changes nothing", async () => {
    const { names } = await openList(chores, (local) =>
      local.ai.answer(
        { items: [{ item: 1, title: "change the kitchen lamp", tag: null }] },
        answer,
      ),
    );
    await chooseInMenu(t("app.optionsFor", { name: lamp }), t("capture.organize"));
    await expect.element(dialog().getByText(t("organize.after"))).toBeVisible();
    await button(t("organize.keep")).click();
    await expect.element(dialog()).not.toBeInTheDocument();
    expect(await names()).toEqual([maria, "Milk", lamp]);

    await chooseInMenu(t("app.optionsFor", { name: maria }), t("capture.organize"));
    await button(t("organize.apply")).click();
    await expect.poll(names).toEqual(["Call Maria", "Milk", lamp]);
  });

  test("Escape while the changes are being saved doesn't lose Undo", async () => {
    const { client, names } = await openList(chores, (local) => local.ai.answer(answer));
    await chooseInMenu(t("bulk.menu"), t("organize.items"));
    const apply = button(t("organize.applyMany", { number: "2" }));
    await expect.element(apply).toBeVisible();
    const release = client.holdNext("bulkItems");
    await apply.click();
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog()).toBeVisible();
    release();
    await button(t("list.undo")).click();
    await expect.poll(names).toEqual([maria, "Milk", lamp]);
  });

  test("an item someone changed meanwhile keeps their change, and the note says so", async () => {
    const { client, listId, items, names } = await openList(chores, (local) =>
      local.ai.answer(answer),
    );
    await chooseInMenu(t("bulk.menu"), t("organize.items"));
    const apply = button(t("organize.applyMany", { number: "2" }));
    await expect.element(apply).toBeVisible();
    await client.updateItem(listId, (await items())[2]!.id, { name: "Buy a lamp", version: 1 });
    await apply.click();
    await expect.element(page.getByText(t("organize.leftOne"))).toBeVisible();
    expect(await names()).toEqual(["Call Maria", "Milk", "Buy a lamp"]);
  });

  test("organizing a short list sends nothing before AI features are allowed", async () => {
    let sent = 0;
    await openList(
      chores,
      (local) => {
        local.organizeItems = async () => {
          sent += 1;
          throw limitReached;
        };
      },
      { enabled: true, consented: false },
    );
    await chooseInMenu(t("bulk.menu"), t("organize.items"));
    const question = page.getByRole("alertdialog", { name: t("aiConsent.title") });
    await expect.element(question).toBeVisible();
    expect(sent).toBe(0);
    await question.getByRole("button", { name: t("aiConsent.allow") }).click();
    await expect.poll(() => sent).toBe(1);
  });

  test("a long list says how many AI requests it uses, then asks to allow AI features", async () => {
    await openList(
      {
        name: "Long",
        kind: "simple",
        items: Array.from({ length: 51 }, (_, index) => ({ name: `${lamp} ${index + 1}` })),
      },
      (local) => local.failNext("organizeItems", limitReached),
      { enabled: true, consented: false },
    );
    await chooseInMenu(t("bulk.menu"), t("organize.items"));
    const question = page.getByRole("alertdialog");
    await expect
      .element(question.getByText(t("organize.confirmDetail", { requests: "2", limit: "100" })))
      .toBeVisible();
    await question.getByRole("button", { name: t("capture.organize") }).click();
    await page
      .getByRole("alertdialog", { name: t("aiConsent.title") })
      .getByRole("button", { name: t("aiConsent.allow") })
      .click();
    const date = "January 1";
    await expect
      .element(dialog().getByText(t("organize.notEnough", { requests: "2", date })))
      .toBeVisible();
  });

  test("a model failure offers Try again, and nothing to organize uses no request", async () => {
    const { client } = await openList(chores);
    await chooseInMenu(t("app.optionsFor", { name: "Milk" }), t("capture.organize"));
    await expect.element(dialog().getByText(t("organize.noRequest"))).toBeVisible();
    await dialog()
      .getByRole("button", { name: t("app.close") })
      .first()
      .click();

    await chooseInMenu(t("bulk.menu"), t("organize.items"));
    await expect.element(dialog().getByText(t("organize.failed"))).toBeVisible();
    client.ai.answer(answer);
    await button(t("app.retry")).click();
    await expect.element(dialog().getByText("Call Maria", { exact: true })).toBeVisible();
  });
});
