import { setUses24hourClock } from "@quintal/mobile-testing/expo-localization";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import HistoryRoute from "../../app/(tabs)/(history)/history.tsx";
import TabsLayout from "../../app/(tabs)/_layout.tsx";
import { pick, pickerField } from "../../testing/pickers.ts";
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

  test("HIS-1: in Portuguese on a 24-hour phone, the date picker opens any earlier day and Hoje comes back", async () => {
    setUses24hourClock(true);
    await show(<HistoryRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: yesterdayTaken,
    });
    await pick(dayField("Dia"), yesterday);
    await expect.element(button("Losartana, Tomado às 08:10")).toBeVisible();
    await expect.element(button("Losartana, Não tomado, era às 20:00")).toBeVisible();
    await expect
      .element(button(`Losartana, Compra de 30 por ${price("pt-BR", 2490)}`))
      .toBeVisible();
    await pick(dayField("Dia"), "2026-12-01");
    await expect.element(page.getByText("Nada registrado neste dia")).toBeVisible();
    await button("Dia seguinte").click();
    await expect.element(dayField("Dia")).toHaveValue("2026-12-02");
    await button("Hoje").click();
    await expect.element(dayField("Dia")).toHaveValue(today);
  });

  test("in Portuguese, a cream's day reads usado and não usado", async () => {
    setUses24hourClock(true);
    await show(<HistoryRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: (client) =>
        yesterdayTaken(client, { name: "Hidratante", form: "cream", unit: "g", stock: 50 }),
    });
    await pick(dayField("Dia"), yesterday);
    await expect.element(button("Hidratante, Usado às 08:10, 1 g")).toBeVisible();
    await expect.element(button("Hidratante, Não usado, era às 20:00, 1 g")).toBeVisible();
  });

  test("a day still to come stays on today", async () => {
    await show(<HistoryRoute />, { timeZone: () => timeZone, before: yesterdayTaken });
    await pick(dayField(), "2026-12-09");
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

  test("an archived medicine's doses still show on their day", async () => {
    await show(<HistoryRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        const { medicine } = await yesterdayTaken(client);
        await client.archiveMedicine(medicine.id);
      },
    });
    await button("Previous day").click();
    await expect.element(button(`Losartana, Taken at ${clock(8, 10)}`)).toBeVisible();
  });

  test("on Android, the day opens in the system dialog", async () => {
    setPlatform("android");
    await show(<HistoryRoute />, { timeZone: () => timeZone, before: yesterdayTaken });
    await pick(dayField(), yesterday);
    await expect.element(button(`Losartana, Taken at ${clock(8, 10)}`)).toBeVisible();
  });

  test("offline before the day was ever loaded, it says so and the day bar stays", async () => {
    onlineManager.setOnline(false);
    await show(<HistoryRoute />);
    await expect
      .element(
        page.getByText("This day isn't on this phone yet. It shows up when you're back online."),
      )
      .toBeVisible();
    await expect.element(button("Previous day")).toBeVisible();
  });

  test("a day that fails to load offers Try again", async () => {
    await show(<HistoryRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await yesterdayTaken(client);
        client.failNext("history", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("This day didn't load.")).toBeVisible();
    await button("Try again").click();
    await expect.element(button(`Losartana, Due at ${clock(20)}`)).toBeVisible();
  });

  test("REP-7: the tabs are Today, Medicines, History and Progress, and History shows only days", async () => {
    await show(<TabsLayout />);
    await expect.element(page.getByRole("tab", { name: "Progress" })).toBeVisible();
    expect(
      page
        .getByRole("tab")
        .elements()
        .map((tab) => tab.textContent),
    ).toEqual(["Today", "Medicines", "History", "Progress"]);

    await show(<HistoryRoute />, { timeZone: () => timeZone, before: yesterdayTaken });
    await expect.element(dayField()).toHaveValue(today);
    await expect.element(button("Days")).not.toBeInTheDocument();
    await expect.element(button("Progress")).not.toBeInTheDocument();
  });

  test.each([
    { device: "iPad", os: "ios" as const, pad: true, orientation: "vertical" },
    { device: "iPhone", os: "ios" as const, pad: false, orientation: "horizontal" },
    { device: "Android", os: "android" as const, pad: false, orientation: "horizontal" },
  ])("PLT-2: on $device the tabs show as a $orientation list", async ({ os, pad, orientation }) => {
    setPlatform(os, undefined, { pad });
    await show(<TabsLayout />);
    await expect
      .element(page.getByRole("tablist"))
      .toHaveAttribute("aria-orientation", orientation);
  });

  test("REP-7 in Portuguese: the tabs read Hoje, Remédios, Histórico and Progresso", async () => {
    await show(<TabsLayout />, { locale: "pt-BR" });
    await expect.element(page.getByRole("tab", { name: "Progresso" })).toBeVisible();
    expect(
      page
        .getByRole("tab")
        .elements()
        .map((tab) => tab.textContent),
    ).toEqual(["Hoje", "Remédios", "Histórico", "Progresso"]);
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

  test("a day with nothing on it says so", async () => {
    await show(<HistoryRoute />);
    await expect.element(page.getByText("Nothing recorded on this day")).toBeVisible();
  });
});
