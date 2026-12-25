import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import HistoryRoute from "../../app/(tabs)/(history)/history.tsx";
import { pickerField } from "../../testing/pickers.ts";
import { useTestScreen } from "../../testing/screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const yesterday = "2026-12-03";
const today = "2026-12-04";

function at(day: number, hours: number, minutes = 0) {
  return new Date(2026, 11, day, hours, minutes);
}

function clock(hours: number, minutes = 0) {
  return new Intl.DateTimeFormat("en", { timeStyle: "short" }).format(at(4, hours, minutes));
}

function price(locale: string, cents: number) {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(cents / 100);
}

async function yesterdayTaken(client: LocalCapshugClient, overrides: Partial<CreateMedicine> = {}) {
  vi.setSystemTime(at(3, 7));
  const medicine = await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 10,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: yesterday,
        times: [
          { time: "08:00", amount: 1 },
          { time: "20:00", amount: 1 },
        ],
        every: 1,
        unit: "day",
      },
    ],
    ...overrides,
  });
  vi.setSystemTime(at(3, 8, 10));
  const [morning] = (await client.history(yesterday)).doses;
  await client.takeDoses({
    doses: [{ id: morning!.id, version: morning!.version }],
    takenAt: at(3, 8, 10).toISOString(),
  });
  await client.recordStock(medicine.id, {
    id: client.newId(),
    kind: "refill",
    quantity: 30,
    priceCents: 2490,
    currency: "BRL",
  });
  vi.setSystemTime(at(4, 10));
  return { medicine, morning: morning! };
}

const dayField = (name = "Day") => pickerField(name);
const button = (name: string) => page.getByRole("button", { name, exact: true });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(4, 10));
});

afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("Capshug's History screen", () => {
  const { show } = useTestScreen();

  test("HIS-1: opens on today, steps back to yesterday's doses and refill, and Today comes back", async () => {
    await show(<HistoryRoute />, { timeZone: () => timeZone, before: yesterdayTaken });
    await expect.element(dayField()).toHaveValue(today);
    await expect.element(button(`Losartana, Late, due at ${clock(8)}`)).toBeVisible();
    await expect.element(button(`Losartana, Due at ${clock(20)}`)).toBeVisible();
    await expect.element(button("Today")).not.toBeInTheDocument();
    await expect.element(button("Next day")).not.toBeInTheDocument();

    await button("Previous day").click();
    await expect.element(dayField()).toHaveValue(yesterday);
    await expect.element(button(`Losartana, Taken at ${clock(8, 10)}`)).toBeVisible();
    await expect.element(button(`Losartana, Missed, due at ${clock(20)}`)).toBeVisible();
    await expect.element(button(`Losartana, Bought 30 for ${price("en", 2490)}`)).toBeVisible();

    await button("Today").click();
    await expect.element(dayField()).toHaveValue(today);
    await expect.element(button("Today")).not.toBeInTheDocument();
  });

  test("tapping a dose or a refill opens it to edit on its day", async () => {
    const { client } = await show(<HistoryRoute />, {
      timeZone: () => timeZone,
      before: yesterdayTaken,
    });
    const [taken] = (await client.history(yesterday)).doses;
    const [refill] = (await client.history(yesterday)).refills;
    await button("Previous day").click();
    await button(`Losartana, Taken at ${clock(8, 10)}`).click();
    expect(routerNavigations().at(-1)).toBe(`/history/${yesterday}/doses/${taken!.id}`);
    await button(`Losartana, Bought 30 for ${price("en", 2490)}`).click();
    expect(routerNavigations().at(-1)).toBe(`/history/${yesterday}/refills/${refill!.id}`);
  });

  test("offline, a day already loaded still shows its doses", async () => {
    await show(<HistoryRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await yesterdayTaken(client);
      },
    });
    const dose = button(`Losartana, Due at ${clock(20)}`);
    await expect.element(dose).toBeVisible();
    onlineManager.setOnline(false);
    await expect.element(page.getByText(/offline/i)).toBeVisible();
    await expect.element(dose).toBeVisible();
  });

  test("offline before the day was ever loaded, it says so and the day bar stays", async () => {
    onlineManager.setOnline(false);
    await show(<HistoryRoute />);
    await expect
      .element(page.getByText("Your history for this day will appear when you're back online."))
      .toBeVisible();
    await expect.element(button("Previous day")).toBeVisible();
  });

  test("SCH-11: a dose taken when needed shows how many were taken", async () => {
    await show(<HistoryRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        const medicine = await client.createMedicine({
          id: client.newId(),
          name: "Dipirona",
          form: "pill",
          stock: 10,
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: today }],
        });
        await client.takeAsNeeded(medicine.id, { id: client.newId(), amount: 2 });
      },
    });
    await expect.element(button(`Dipirona, Taken at ${clock(10)}, 2 at once`)).toBeVisible();
  });
});
