import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { TastikApiError } from "@tastik/client";
import { isDone } from "@tastik/contracts";
import type { ListSeed } from "@tastik/client/local";
import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { FirstList, useTestScreen } from "../../testing/screen.tsx";
import { ListDetailScreen } from "../list/screen.tsx";

const packing: ListSeed = { name: "Packing", kind: "simple", items: [{ name: "Socks" }] };
const list = <FirstList screen={(listId) => <ListDetailScreen listId={listId} />} />;
const onDay = (day: number) => new Date(2026, 0, 5 + day, 9);
const paywallOpened = () => routerNavigations().filter((path) => path === "/subscribe");

describe("SET-2: the review prompt on the phone", () => {
  const { show } = useTestScreen();
  beforeEach(() => forgetRouterNavigations());

  async function phone() {
    const { client, review } = await show(list, { lists: [packing] });
    const [opened] = await client.listLists();
    const listId = opened?.id ?? "";
    const items = async () => (await client.getList(listId)).items;
    const socksDone = async () => {
      const socks = (await items()).find(({ name }) => name === "Socks");
      return socks && isDone(socks);
    };
    await expect.element(page.getByText("Socks")).toBeVisible();

    async function counted(change: () => Promise<void>) {
      const before = review.actions();
      await change();
      await expect.poll(review.actions).toBe(before + 1);
      await review.recorded();
    }

    return {
      client,
      review,
      tick: (day: number) =>
        counted(async () => {
          review.clock.today = onDay(day);
          const before = await socksDone();
          await page.getByLabelText("Socks", { exact: true }).click();
          await expect.poll(socksDone).toBe(!before);
        }),
      add: (day: number, name: string) =>
        counted(async () => {
          review.clock.today = onDay(day);
          await page.getByRole("textbox", { name: "Add an item" }).fill(name);
          await page.getByRole("button", { name: "Add", exact: true }).click();
          await expect.poll(async () => (await items()).map((item) => item.name)).toContain(name);
        }),
      tryToTick: async (day: number, refused: () => Promise<void>) => {
        review.clock.today = onDay(day);
        const before = { done: await socksDone(), actions: review.actions() };
        await page.getByLabelText("Socks", { exact: true }).click();
        await refused();
        expect(await socksDone()).toBe(before.done);
        expect(review.actions()).toBe(before.actions);
      },
    };
  }

  test("asks once there are 10 changes on 7 different days, then not again inside 180 days", async () => {
    const { tick, add, review } = await phone();
    await add(0, "Hat");
    for (const day of [0, 0, 0, 0, 1, 2, 3, 4]) await tick(day);
    await add(5, "Charger");
    expect(review.requests()).toBe(0);
    await tick(6);
    expect(review.requests()).toBe(1);
    for (const day of [6, 7, 30, 90, 179]) await tick(day);
    await add(179, "Scarf");
    expect(review.requests()).toBe(1);
  });

  test("a change refused for a lapsed subscription or one that fails doesn't count", async () => {
    const { client, tick, tryToTick, review } = await phone();
    for (const day of [0, 0, 0, 1, 2, 3, 4, 5, 6]) await tick(day);
    client.lapse();
    await tryToTick(6, () => expect.poll(paywallOpened).toEqual(["/subscribe"]));
    client.subscribe();
    client.failNext("updateItem", new TastikApiError(404, { error: "item_not_found" }));
    await tryToTick(6, () =>
      expect.element(page.getByText("This item was deleted.")).toBeVisible(),
    );
    expect(review.requests()).toBe(0);
    await tick(6);
    expect(review.requests()).toBe(1);
  });
});
