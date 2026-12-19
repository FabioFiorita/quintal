import {
  forgetRouterNavigations,
  routerNavigations,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { TastikApiError, useLists, useSubscription } from "@tastik/client";
import { isDone } from "@tastik/contracts";
import {
  createLocalTastikClient,
  createLocalTastikWorld,
  type ListSeed,
} from "@tastik/client/local";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { createLocalOldAppData } from "@quintal/import/device/local";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { findOldTastik } from "../import/find.ts";
import { oldTastikPhones } from "../import/fixtures.ts";
import { ListDetailScreen } from "../list/screen.tsx";
import { ListsScreen } from "../lists/screen.tsx";
import { SubscribeScreen } from "./screen.tsx";

const wording = {
  en: {
    readOnly: "Your own lists are read-only until you subscribe.",
    ownerLapsed: "This list is read-only until its owner subscribes again.",
    subscribe: "Subscribe",
    newItem: "Add an item",
    add: "Add",
    view: "Sort and show",
    showCompleted: "Show completed items",
    close: "Close",
  },
  "pt-BR": {
    readOnly: "Suas próprias listas ficam só para leitura até você assinar.",
    ownerLapsed: "Esta lista fica só para leitura até quem a criou assinar de novo.",
    subscribe: "Assinar",
    newItem: "Adicione um item",
    add: "Adicionar",
    view: "Ordenar e mostrar",
    showCompleted: "Mostrar itens concluídos",
    close: "Fechar",
  },
} as const;

const packing: ListSeed = {
  name: "Packing",
  kind: "simple",
  items: [{ name: "Socks" }, { name: "Passport", done: true }],
};
function SubscriptionCheck() {
  return <span>{`check ${useSubscription().status}`}</span>;
}

const list = <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />;
const paywallOpened = () => routerNavigations().filter((path) => path === "/subscribe");
const alerts = () => page.getByRole("alert").elements();

describe("PAY-1: a lapsed subscriber on the phone", () => {
  const { show } = useTestScreen();
  beforeEach(() => forgetRouterNavigations());
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test.each(["en", "pt-BR"] as const)(
    "reads their lists in %s, and a change opens the paywall without an error",
    async (locale) => {
      const words = wording[locale];
      const { client } = await show(list, { locale, subscribed: false, lists: [packing] });
      await expect.element(page.getByText(words.readOnly)).toBeVisible();
      await expect.element(page.getByText("Socks")).toBeVisible();

      await page.getByRole("button", { name: words.view }).click();
      await page.getByRole("switch", { name: words.showCompleted }).click();
      await page.getByRole("button", { name: words.close }).first().click();
      await expect.element(page.getByText("Passport")).not.toBeInTheDocument();
      const [opened] = await client.listLists();
      await expect
        .poll(async () => (await client.getList(opened?.id ?? "")).preferences.showCompleted)
        .toBe(false);
      expect(paywallOpened()).toEqual([]);

      await page.getByRole("textbox", { name: words.newItem }).fill("Hat");
      await page.getByRole("button", { name: words.add, exact: true }).click();
      await expect.poll(paywallOpened).toEqual(["/subscribe"]);
      await page.getByLabelText("Socks", { exact: true }).click();
      await expect.poll(paywallOpened).toEqual(["/subscribe", "/subscribe"]);

      const [summary] = await client.listLists();
      const detail = await client.getList(summary?.id ?? "");
      expect(detail.items.map((item) => ({ name: item.name, done: isDone(item) }))).toEqual([
        { name: "Socks", done: false },
        { name: "Passport", done: true },
      ]);
      await expect.element(page.getByText("Hat")).not.toBeInTheDocument();
      expect(alerts()).toEqual([]);

      await page.getByRole("button", { name: words.subscribe, exact: true }).click();
      expect(paywallOpened()).toHaveLength(3);
    },
  );

  test("an invited person without a subscription edits a shared list with no note and no paywall", async () => {
    const world = createLocalTastikWorld();
    const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
    const groceries = await ana.createList({ id: ana.newId(), name: "Groceries", kind: "simple" });
    await ana.createItem(groceries.id, { id: ana.newId(), name: "Lemons" });
    await ana.invite(groceries.id, { email: "you@example.com" });
    await show(list, {
      world,
      subscribed: false,
      before: async (local) => {
        const [invitation] = await local.receivedInvitations();
        await local.acceptInvitation(invitation!.id);
      },
    });
    await expect.element(page.getByText("Lemons")).toBeVisible();
    await page.getByRole("textbox", { name: wording.en.newItem }).fill("Eggs");
    await page.getByRole("button", { name: wording.en.add, exact: true }).click();
    await expect.element(page.getByText("Eggs")).toBeVisible();
    expect((await ana.getList(groceries.id)).items.map((item) => item.name)).toEqual([
      "Lemons",
      "Eggs",
    ]);
    expect(page.getByText(wording.en.readOnly).elements()).toEqual([]);
    expect(paywallOpened()).toEqual([]);
    expect(alerts()).toEqual([]);
  });

  test.each(["en", "pt-BR"] as const)(
    "in %s, an editor's change to a list whose owner lapsed says the list is read-only, without the paywall",
    async (locale) => {
      const words = wording[locale];
      const world = createLocalTastikWorld();
      const ana = createLocalTastikClient({ world, account: "ana@example.com", name: "Ana" });
      const groceries = await ana.createList({
        id: ana.newId(),
        name: "Groceries",
        kind: "simple",
      });
      await ana.createItem(groceries.id, { id: ana.newId(), name: "Lemons" });
      await ana.invite(groceries.id, { email: "you@example.com" });
      await show(list, {
        world,
        locale,
        before: async (local) => {
          const [invitation] = await local.receivedInvitations();
          await local.acceptInvitation(invitation!.id);
        },
      });
      ana.lapse();
      await expect.element(page.getByText("Lemons")).toBeVisible();

      await page.getByLabelText("Lemons", { exact: true }).click();
      await expect.element(page.getByText(words.ownerLapsed)).toBeVisible();
      await page.getByRole("textbox", { name: words.newItem }).fill("Eggs");
      await page.getByRole("button", { name: words.add, exact: true }).click();
      await expect.element(page.getByText(words.ownerLapsed)).toBeVisible();

      const detail = await ana.getList(groceries.id);
      expect(detail.items.map((item) => ({ name: item.name, done: isDone(item) }))).toEqual([
        { name: "Lemons", done: false },
      ]);
      expect(page.getByText(words.readOnly).elements()).toEqual([]);
      expect(paywallOpened()).toEqual([]);
    },
  );

  test("the owner's own change to a shared list after their subscription lapsed opens the paywall", async () => {
    const world = createLocalTastikWorld();
    const { client } = await show(list, {
      world,
      before: async (local) => {
        const groceries = await local.createList({
          id: local.newId(),
          name: "Groceries",
          kind: "simple",
        });
        await local.createItem(groceries.id, { id: local.newId(), name: "Lemons" });
        const invitation = await local.invite(groceries.id, { email: "bea@example.com" });
        const bea = createLocalTastikClient({ world, account: "bea@example.com", name: "Bea" });
        await bea.acceptInvitation(invitation.id);
      },
    });
    await expect.element(page.getByText("Lemons")).toBeVisible();
    client.lapse();
    await page.getByLabelText("Lemons", { exact: true }).click();
    await expect.poll(paywallOpened).toEqual(["/subscribe"]);
    expect(page.getByText(wording.en.ownerLapsed).elements()).toEqual([]);
    expect(alerts()).toEqual([]);
  });

  test("sees the note above their lists, and its Subscribe opens the paywall", async () => {
    await show(<ListsScreen />, { subscribed: false, lists: [packing] });
    await expect.element(page.getByText(wording.en.readOnly)).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Open Packing" })).toBeVisible();
    await page.getByRole("button", { name: "Subscribe", exact: true }).click();
    expect(paywallOpened()).toEqual(["/subscribe"]);
  });

  test("PAY-8: a failed subscription check shows the lists without the note or the paywall", async () => {
    await show(
      <>
        <SubscriptionCheck />
        <ListsScreen />
      </>,
      {
        subscribed: false,
        lists: [packing],
        before: async (local) => {
          vi.spyOn(local, "subscription").mockRejectedValue(
            new TastikApiError(503, { error: "subscription_check_failed" }),
          );
        },
      },
    );
    await expect.element(page.getByRole("button", { name: "Open Packing" })).toBeVisible();
    await expect.element(page.getByText("check error")).toBeVisible();
    expect(page.getByText(wording.en.readOnly).elements()).toEqual([]);
    expect(paywallOpened()).toEqual([]);
  });

  test("a subscription that ends mid-session opens the paywall on the next change", async () => {
    const { client } = await show(list, { lists: [packing] });
    await expect.element(page.getByText("Socks")).toBeVisible();
    expect(page.getByText(wording.en.readOnly).elements()).toEqual([]);
    client.lapse();
    await page.getByLabelText("Socks", { exact: true }).click();
    await expect.poll(paywallOpened).toEqual(["/subscribe"]);
    await expect.element(page.getByText(wording.en.readOnly)).toBeVisible();
    expect(alerts()).toEqual([]);
  });

  test("subscribing from the paywall goes back to the list, and the change works", async () => {
    setRouterHistory({ canGoBack: true });
    await show(
      <>
        <SubscribeScreen />
        {list}
      </>,
      { subscribed: false, lists: [packing] },
    );
    await expect.element(page.getByText(wording.en.readOnly)).toBeVisible();
    expect(page.getByRole("button", { name: "Settings" }).elements()).toEqual([]);
    await page.getByRole("textbox", { name: "Add an item" }).fill("Hat");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect.poll(paywallOpened).toEqual(["/subscribe"]);

    await page.getByRole("button", { name: "$14.99 a year, first week free" }).click();
    await expect.poll(routerNavigations).toContain("back");
    await expect.element(page.getByText(wording.en.readOnly)).not.toBeInTheDocument();
    await page.getByRole("textbox", { name: "Add an item" }).fill("Hat");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect.element(page.getByText("Hat")).toBeVisible();
    expect(alerts()).toEqual([]);
  });

  test("a paywall pushed over the lists shows Back while the router still holds only the lists", async () => {
    setRouterHistory({ canGoBack: false, headerBack: true });
    await show(<SubscribeScreen />, { subscribed: false, lists: [packing] });
    await expect.element(page.getByRole("button", { name: "$2.99 a month" })).toBeVisible();
    expect(page.getByRole("button", { name: "Settings" }).elements()).toEqual([]);
  });

  test("subscribing from the first screen opens the lists", async () => {
    await show(<SubscribeScreen />, { subscribed: false });
    await expect.element(page.getByRole("button", { name: "Settings" })).toBeVisible();
    await page.getByRole("button", { name: "$2.99 a month" }).click();
    await expect.poll(routerNavigations).toEqual(["/"]);
  });

  async function bringsInOldLists(client: ReturnType<typeof createLocalTastikClient>) {
    const found = await findOldTastik(createLocalOldAppData(oldTastikPhones.everyday).data, {
      now: new Date("2026-01-01T00:00:00Z"),
      untitled: { list: "Untitled list", item: "Untitled item" },
    });
    if (found.kind !== "ready") throw new Error("Expected v4 lists");
    await client.importV4Data(found.payload);
  }

  function ListNamed({ name }: { name: string }) {
    const id = useLists().data?.find((entry) => entry.name === name)?.id;
    return id === undefined ? null : <ListDetailScreen listId={id} />;
  }

  test("an old Pro buyer restores Pro from a list that can't be free, and can change it again", async () => {
    const { analytics, purchases } = await show(<ListNamed name="Kitchen redo" />, {
      subscribed: false,
      before: bringsInOldLists,
    });
    const restore = page.getByRole("button", { name: "Restore purchases" });
    await expect.element(page.getByText("Bought Pro before? It still counts.")).toBeVisible();
    expect(page.getByRole("button", { name: "Choose lists" }).elements()).toEqual([]);

    await restore.click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "Tastik doesn't see a subscription on this account yet. If you just subscribed, check again in a moment.",
      );
    purchases.nextRestore("failed");
    await restore.click();
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("Tastik couldn't restore your purchases. Try again.");
    expect(analytics.read()).not.toContainEqual({ event: "purchases_restored", properties: {} });

    purchases.storeHoldsPurchase();
    await restore.click();
    await expect.element(page.getByRole("textbox", { name: wording.en.newItem })).toBeVisible();
    await expect.element(restore).not.toBeInTheDocument();
    expect(analytics.read()).toContainEqual({ event: "purchases_restored", properties: {} });
  });

  test("a read-only list that can be free offers both Choose lists and Restore purchases", async () => {
    await show(<ListNamed name="Old ideas" />, {
      locale: "pt-BR",
      subscribed: false,
      before: bringsInOldLists,
    });
    await expect.element(page.getByRole("button", { name: "Escolher listas" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Restaurar compras" })).toBeVisible();
  });
});
