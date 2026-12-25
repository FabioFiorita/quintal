import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { TastikApiError } from "@tastik/client";
import type { createLocalTastikClient, ListSeed } from "@tastik/client/local";
import { translator } from "@tastik/i18n";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "../list/screen.tsx";
import { OrganizeScreen } from "./screen.tsx";

type LocalClient = ReturnType<typeof createLocalTastikClient>;

const maria = "call Maria about the vet, she's at the new clinic on Main Street";
const lamp = "change the kitchen lamp, it's the small screw one";
const chores: ListSeed = {
  name: "Chores",
  kind: "simple",
  items: [{ name: maria }, { name: "Milk" }, { name: lamp }],
};
const limitReached = new TastikApiError(429, {
  error: "ai_limit_reached",
  resetsAt: "2027-01-01T00:00:00.000Z",
});
const answer = {
  items: [
    { item: 1, title: "call Maria", tag: null },
    { item: 2, title: "change the kitchen lamp", tag: null },
  ],
};
const longList = (length: number): ListSeed => ({
  name: "Long",
  kind: "simple",
  items: Array.from({ length }, (_, index) => ({ name: `${lamp} ${index + 1}` })),
});

const list = <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />;
const organizing = (
  <FirstList
    screen={(listId) => (
      <>
        <ListDetailScreen listId={listId} />
        <OrganizeScreen listId={listId} />
      </>
    )}
  />
);

const button = (name: string) => page.getByRole("button", { name, exact: true });
const asking = (name: string) => page.getByRole("alertdialog", { name });

async function opened(client: LocalClient) {
  const [summary] = await client.listLists();
  return client.getList(summary?.id ?? "");
}

const namesIn = async (client: LocalClient) => (await opened(client)).items.map((i) => i.name);

beforeEach(() => forgetRouterNavigations());

describe("opening Organize on the phone", () => {
  const { show } = useTestScreen();
  const t = translator("en");

  test("an item's menu opens it for that item, once AI features are allowed", async () => {
    const { client } = await show(list, {
      locale: "en",
      lists: [chores],
      aiChoice: { enabled: true, consented: false },
    });
    const row = button(t("list.editItem", { name: maria }));
    await row.click({ button: "right" });
    await button(t("capture.organize")).click();
    await asking(t("aiConsent.title"))
      .getByRole("button", { name: t("aiConsent.notNow") })
      .click();
    expect(routerNavigations()).toEqual([]);

    await row.click({ button: "right" });
    await button(t("capture.organize")).click();
    await asking(t("aiConsent.title"))
      .getByRole("button", { name: t("aiConsent.allow") })
      .click();
    const detail = await opened(client);
    await expect
      .poll(routerNavigations)
      .toEqual([`/lists/${detail.id}/organize?item=${detail.items[0]?.id}`]);
  });

  test("not allowing AI features closes it instead of waiting", async () => {
    await show(organizing, { lists: [chores], aiChoice: { enabled: true, consented: false } });
    await asking(t("aiConsent.title"))
      .getByRole("button", { name: t("aiConsent.notNow") })
      .click();
    await expect.poll(routerNavigations).toHaveLength(1);
  });

  test("a long list says how many AI requests it uses before it starts", async () => {
    const { client } = await show(list, { locale: "en", lists: [longList(51)] });
    await button(t("bulk.menu")).click();
    await button(t("organize.items")).click();
    const question = asking(t("organize.confirmTitle", { number: "51" }));
    await expect
      .element(question.getByRole("paragraph"))
      .toHaveTextContent(t("organize.confirmDetail", { requests: "2", limit: "50" }));
    await question.getByRole("button", { name: t("list.cancel") }).click();
    expect(routerNavigations()).toEqual([]);

    await button(t("bulk.menu")).click();
    await button(t("organize.items")).click();
    await question.getByRole("button", { name: t("capture.organize") }).click();
    const { id } = await opened(client);
    await expect.poll(routerNavigations).toEqual([`/lists/${id}/organize`]);
  });
});

describe("organizing on the phone", () => {
  const { show } = useTestScreen();

  test("a whole list shows what would change, leaves what is unticked, and Undo brings it back", async () => {
    const { client } = await show(organizing, {
      lists: [chores],
      before: async (local) => local.ai.answer(answer),
    });
    await expect.element(page.getByText("Tap an item to leave it as it is.")).toBeVisible();
    await expect
      .element(
        page.getByText("about the vet, she's at the new clinic on Main Street", { exact: true }),
      )
      .toBeVisible();
    expect(await namesIn(client)).toEqual([maria, "Milk", lamp]);

    const lampChange = page.getByRole("checkbox", { name: /Change the kitchen lamp/ });
    await expect
      .element(
        page.getByRole("checkbox", { name: /Call Maria.*she's at the new clinic/, checked: true }),
      )
      .toBeVisible();
    await lampChange.click();
    await expect.element(lampChange).not.toBeChecked();
    await button("Organize 1 item").click();
    await expect.poll(() => namesIn(client)).toEqual(["Call Maria", "Milk", lamp]);
    await expect.element(page.getByText("1 item organized")).toBeVisible();

    await button("Undo").click();
    await expect.poll(() => namesIn(client)).toEqual([maria, "Milk", lamp]);
    await expect.element(page.getByText("1 item organized")).not.toBeInTheDocument();
    expect((await opened(client)).items.map((item) => item.notes)).toEqual(["", "", ""]);
  });

  test("an item someone changed meanwhile keeps their change, and the note says so", async () => {
    const { client } = await show(organizing, {
      lists: [chores],
      before: async (local) => local.ai.answer(answer),
    });
    await expect.element(button("Organize 2 items")).toBeVisible();
    const { id, items } = await opened(client);
    await client.updateItem(id, items[2]!.id, { name: "Buy a lamp", version: 1 });
    await button("Organize 2 items").click();
    await expect.element(page.getByText("1 stayed as it was: someone changed it.")).toBeVisible();
    await client.updateItem(id, items[0]!.id, { notes: "Ask about Rex", version: 2 });
    await button("Undo").click();
    await expect
      .element(page.getByText("1 item wasn't undone: it changed since then."))
      .toBeVisible();
    expect(await namesIn(client)).toEqual(["Call Maria", "Milk", "Buy a lamp"]);
  });

  test("a model failure offers Try again, and the limit says when it resets", async () => {
    const { client } = await show(organizing, { lists: [chores] });
    await expect.element(page.getByText("AI features aren't available right now.")).toBeVisible();
    client.failNext("organizeItems", limitReached);
    await button("Try again").click();
    await expect
      .element(page.getByText("You've reached this month's limit. It resets on January 1."))
      .toBeVisible();
    await expect.element(button("Close")).toBeVisible();
  });
});
