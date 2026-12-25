import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import MedicinesRoute from "../../app/(tabs)/(medicines)/medicines.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { MedicinePageScreen } from "./screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const losartanaId = "00000000-0000-4000-8000-0000000000aa";

function on(month: 11 | 12, day: number, hours: number, minutes = 0) {
  return new Date(2026, month - 1, day, hours, minutes);
}

function localDay(instant: Date) {
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`;
}

function price(locale: string, cents: number) {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(cents / 100);
}

async function take(client: LocalCapshugClient, taken: Date) {
  const { doses } = await client.history(localDay(taken));
  const dose = doses.find((found) => found.medicineId === losartanaId);
  await client.editDose(dose!.id, {
    version: dose!.version,
    status: "taken",
    takenAt: taken.toISOString(),
  });
}

function losartana(
  client: LocalCapshugClient,
  medicine: Partial<Omit<CreateMedicine, "id" | "schedules">> = {},
) {
  return client.createMedicine({
    id: losartanaId,
    name: "Losartana Potássica",
    strength: "50 mg",
    form: "pill",
    stock: 30,
    catalogCode: "105830828",
    notes: "Keep away from heat",
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: "2026-11-26",
        times: [{ time: "08:00", amount: 1 }],
        every: 1,
        unit: "day",
      },
    ],
    ...medicine,
  });
}

async function seeded(client: LocalCapshugClient) {
  vi.setSystemTime(on(11, 26, 7));
  await losartana(client);
  for (let day = on(11, 26, 7); day <= on(12, 4, 7); day = new Date(day.getTime() + 86_400_000)) {
    vi.setSystemTime(day);
    await client.day(localDay(day));
  }
  vi.setSystemTime(on(12, 4, 10));
  for (const day of [26, 27, 28, 29]) await take(client, on(11, day, 8, 5));
  await take(client, on(12, 1, 9));
  for (const day of [2, 3, 4]) await take(client, on(12, day, 8));
  await client.recordStock(losartanaId, {
    id: client.newId(),
    kind: "refill",
    quantity: 30,
    priceCents: 3000,
    currency: "BRL",
    occurredAt: on(12, 2, 12).toISOString(),
  });
}

const button = (name: string) => page.getByRole("button", { name, exact: true });
const section = (name: string) =>
  page.getByRole("heading", { name, exact: true }).element().parentElement!;
const rowsIn = (name: string) =>
  Array.from(section(name).querySelectorAll('[role="button"]'), (row) =>
    row.getAttribute("aria-label"),
  );

async function recordOn(client: LocalCapshugClient, date: string, kind: "doses" | "refills") {
  const history = await client.history(date);
  return history[kind].filter(({ medicineId }) => medicineId === losartanaId).map(({ id }) => id);
}
const chart = (name: string) => page.getByRole("img", { name, exact: true });
const menu = () => page.getByRole("toolbar");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(on(12, 4, 10));
});

afterEach(() => {
  setPlatform("ios");
  onlineManager.setOnline(true);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Capshug's medicine page", () => {
  const { show } = useTestScreen();

  test("MPG-1: tapping a medicine on the Medicines tab opens its page", async () => {
    await show(<MedicinesRoute />, { before: (client) => losartana(client) });
    await page.getByText("Losartana Potássica").click();
    expect(routerNavigations()).toEqual([`/medicines/${losartanaId}`]);
  });

  test("MPG-1: Refill and the actions open their screens, and Archive goes back", async () => {
    const { client } = await show(<MedicinePageScreen medicineId={losartanaId} />, {
      before: (client) => losartana(client),
    });
    await button("Refill").click();
    for (const action of ["Edit", "Correct stock", "Treatment limit"]) {
      await button("Options for Losartana Potássica").click();
      await menu().getByRole("button", { name: action, exact: true }).click();
    }
    const at = `/medicines/${losartanaId}`;
    expect(routerNavigations()).toEqual([
      `${at}/refill`,
      `${at}/edit`,
      `${at}/stock`,
      `${at}/treatment-limit`,
    ]);
    await button("Options for Losartana Potássica").click();
    const answer = client.holdNext("archiveMedicine");
    await menu().getByRole("button", { name: "Archive" }).click();
    expect(routerNavigations().at(-1)).toBe("back");
    answer();
    await expect.poll(() => client.listMedicines()).toMatchObject([{ status: "archived" }]);
  });

  test.each([
    { platform: "ios", opens: "toolbar" },
    { platform: "android", opens: "dialog" },
  ] as const)(
    "MPG-1 and ADD-11: Delete asks first, then goes back, on $platform",
    async ({ platform, opens }) => {
      setPlatform(platform);
      const { client } = await show(<MedicinePageScreen medicineId={losartanaId} />, {
        before: (client) => losartana(client),
      });
      await button("Options for Losartana Potássica").click();
      await page.getByRole(opens).getByRole("button", { name: "Delete" }).click();
      await page
        .getByRole("alertdialog", { name: "Delete Losartana Potássica?" })
        .getByRole("button", { name: "Delete" })
        .click();
      await expect.poll(routerNavigations).toEqual(["back"]);
      expect(await client.listMedicines()).toEqual([]);
    },
  );

  test("SUB-12: after the subscription ends, the page still reads and every change opens the paywall", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await seeded(client);
        client.lapse();
      },
    });
    await expect.element(page.getByText("Keep away from heat")).toBeVisible();
    await expect.element(page.getByRole("link", { name: "Leaflet on Anvisa" })).toBeVisible();
    await expect
      .element(chart("7 on time, 1 late, 1 missed, 0 skipped. 78% on time"))
      .toBeVisible();
    await button("Refill").click();
    const actions = ["Edit", "Correct stock", "Treatment limit", "Pause", "Archive", "Delete"];
    for (const action of actions) {
      await button("Options for Losartana Potássica").click();
      await menu().getByRole("button", { name: action, exact: true }).click();
    }
    expect(routerNavigations()).toEqual(Array.from({ length: 7 }, () => "/subscribe"));
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
  });

  test("when the last 30 days fail to load, the page keeps the medicine and offers Try again", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await seeded(client);
        client.failNext("report", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("Keep away from heat")).toBeVisible();
    await expect.element(page.getByText("The report didn't load.")).toBeVisible();
    await button("Try again").click();
    await expect
      .element(chart("7 on time, 1 late, 1 missed, 0 skipped. 78% on time"))
      .toBeVisible();
  });

  test("MPG-1: the last 7 doses and the refills read newest first, and each opens its edit screen", async () => {
    const { client } = await show(<MedicinePageScreen medicineId={losartanaId} />, {
      timeZone: () => timeZone,
      before: seeded,
    });
    await expect.element(page.getByRole("heading", { name: "Recent doses" })).toBeVisible();
    expect(rowsIn("Recent doses")).toEqual([
      "Dec 4, Taken at 8:00 AM",
      "Dec 3, Taken at 8:00 AM",
      "Dec 2, Taken at 8:00 AM",
      "Dec 1, Taken late, at 9:00 AM",
      "Nov 30, Missed, due at 8:00 AM",
      "Nov 29, Taken at 8:05 AM",
      "Nov 28, Taken at 8:05 AM",
    ]);
    expect(rowsIn("Recent refills")).toEqual([`Dec 2, Bought 30 for ${price("en", 3000)}`]);

    await button("Dec 1, Taken late, at 9:00 AM").click();
    await button(`Dec 2, Bought 30 for ${price("en", 3000)}`).click();
    const [dose] = await recordOn(client, "2026-12-01", "doses");
    const [refill] = await recordOn(client, "2026-12-02", "refills");
    expect(routerNavigations()).toEqual([
      `/history/2026-12-01/doses/${dose}`,
      `/history/2026-12-02/refills/${refill}`,
    ]);
  });

  test("SUB-12: after the subscription ends, a recent dose or refill opens the paywall", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await seeded(client);
        client.lapse();
      },
    });
    forgetRouterNavigations();
    await button("Dec 4, Taken at 8:00 AM").click();
    await button(`Dec 2, Bought 30 for ${price("en", 3000)}`).click();
    expect(routerNavigations()).toEqual(["/subscribe", "/subscribe"]);
  });
});
