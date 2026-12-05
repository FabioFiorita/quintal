import { CapshugApiError } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { focusManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const onDay = (day: number) => new Date(2026, 11, 4 + day, 9);
const button = (name: string) => page.getByRole("button", { name, exact: true });
const paywallOpened = () => routerNavigations().filter((path) => path === "/subscribe");

function add(client: LocalCapshugClient, name: string) {
  return client.createMedicine({
    id: client.newId(),
    name,
    form: "pill",
    stock: 30,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: "2026-12-04",
        times: [{ time: "08:00", amount: 1 }],
        every: 1,
        unit: "day",
      },
    ],
  });
}

async function stockOf(client: LocalCapshugClient, name: string) {
  return (await client.listMedicines()).find((medicine) => medicine.name === name)?.stock;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 4, 0, 30));
  forgetRouterNavigations();
});

afterEach(() => {
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

describe("ONB-9: the review prompt on the phone", () => {
  const { show } = useTestScreen();

  async function phone() {
    const { client, review } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana");
        await add(client, "Metformina");
        vi.setSystemTime(new Date(2026, 11, 4, 8, 5));
      },
    });
    await expect.element(button("Take Losartana")).toBeVisible();

    async function counted(day: number, tap: string) {
      review.clock.today = onDay(day);
      const before = review.actions();
      await button(tap).click();
      await expect.poll(review.actions).toBe(before + 1);
      await review.recorded();
      await button("Undo").click();
      await expect.element(button("Take Losartana")).toBeVisible();
      await expect.poll(() => stockOf(client, "Losartana")).toBe(30);
    }

    return {
      client,
      review,
      take: (day: number) => counted(day, "Take Losartana"),
      takeAll: (day: number) => counted(day, "Took all"),
      tryToTake: async (day: number, refused: () => Promise<void>) => {
        review.clock.today = onDay(day);
        const before = review.actions();
        await button("Take Losartana").click();
        await refused();
        await expect.element(button("Take Losartana")).toBeVisible();
        expect(await stockOf(client, "Losartana")).toBe(30);
        expect(review.actions()).toBe(before);
      },
    };
  }

  test("asks once after 10 doses with the first 7 days back, then not again the next day", async () => {
    const { take, takeAll, review } = await phone();
    await takeAll(0);
    for (const day of [0, 1, 2, 3, 4, 5, 6, 6]) await take(day);
    await takeAll(6);
    expect(review.actions()).toBe(10);
    expect(review.requests()).toBe(0);
    await take(7);
    expect(review.requests()).toBe(1);
    for (let dose = 0; dose < 10; dose += 1) await take(8);
    expect(review.requests()).toBe(1);
  });

  test("a dose that fails or is refused for a lapsed subscription doesn't count", async () => {
    const { client, take, tryToTake, review } = await phone();
    for (const day of [0, 1, 2, 3, 4, 5, 6, 7, 7]) await take(day);
    client.failNext("takeDoses", new CapshugApiError(409, { error: "dose_changed" }));
    await tryToTake(7, async () => {
      const changed = page.getByRole("alertdialog");
      await expect
        .element(changed)
        .toHaveAccessibleName("This dose changed on another device. Check it and try again.");
      await changed.getByRole("button").click();
    });
    client.lapse();
    await tryToTake(7, () => expect.poll(paywallOpened).toEqual(["/subscribe"]));
    expect(review.requests()).toBe(0);
    client.subscribe();
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await take(7);
    expect(review.requests()).toBe(1);
  });
});
