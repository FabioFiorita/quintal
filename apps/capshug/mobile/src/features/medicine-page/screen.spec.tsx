import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { setUses24hourClock } from "@quintal/mobile-testing/expo-localization";
import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { onlineManager } from "@tanstack/react-query";
import { Linking } from "react-native";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import MedicinesRoute from "../../app/(tabs)/(medicines)/medicines.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { MedicinePageScreen } from "./screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const losartanaId = "00000000-0000-4000-8000-0000000000aa";
const leaflet = "https://consultas.anvisa.gov.br/#/bulario/q/?numeroRegistro=105830828";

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
const sheet = () => page.getByRole("dialog");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(on(12, 4, 10));
});

afterEach(() => {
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

  test("MPG-1, MPG-3 and MPG-4: the page shows the medicine, its stock, schedule, notes and its last 30 days", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      timeZone: () => timeZone,
      before: seeded,
    });
    await expect.element(page.getByRole("heading", { name: "Losartana Potássica" })).toBeVisible();
    await expect.element(page.getByText("50 mg", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Pill", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Active ingredient: losartana")).toBeVisible();
    await expect.element(page.getByText("Stock runs out in 52 days")).toBeVisible();
    await expect.element(page.getByText("Every day at 8:00 AM (1 pill)")).toBeVisible();
    await expect.element(page.getByText("Reminder: Notification")).toBeVisible();
    await expect.element(page.getByText("Keep away from heat")).toBeVisible();
    await expect.element(button("Refill")).toBeVisible();
    await expect.element(button("Take Losartana Potássica")).not.toBeInTheDocument();
    await expect.element(page.getByText("Past pauses")).not.toBeInTheDocument();

    await expect.element(page.getByRole("heading", { name: "Last 30 days" })).toBeVisible();
    await expect
      .element(chart("7 on time, 1 late, 1 missed, 0 skipped. 78% on time"))
      .toBeVisible();
    await expect.element(page.getByText("3 days with scheduled doses")).toBeVisible();
    await expect
      .element(chart("Dec 1: 0 on time, 1 late, 0 missed, 0 skipped"))
      .toBeInTheDocument();
    await expect.element(page.getByRole("heading", { name: price("en", 3000) })).toBeVisible();
    await expect
      .element(chart(`Losartana Potássica: ${price("en", 3000)}`))
      .not.toBeInTheDocument();
    expect(page.getByText("Nov 5", { exact: true }).elements()).toHaveLength(2);
    expect(
      page
        .getByText("Dec 4", { exact: true })
        .elements()
        .filter((label) => !label.closest('[role="button"]')),
    ).toHaveLength(2);
  });

  test("MPG-1: past pauses show their dates", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await losartana(client);
        vi.setSystemTime(on(12, 5, 9));
        await client.pauseMedicine(losartanaId, { until: null });
        vi.setSystemTime(on(12, 8, 9));
        await client.resumeMedicine(losartanaId);
      },
    });
    await expect.element(page.getByRole("heading", { name: "Past pauses" })).toBeVisible();
    await expect.element(page.getByText("Dec 5, 2026 to Dec 8, 2026")).toBeVisible();
  });

  test("MPG-4: an on-time streak can predate an empty 30-day report", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await seeded(client);
        await client.pauseMedicine(losartanaId, { until: null });
        vi.setSystemTime(new Date(2027, 0, 10, 12));
      },
    });
    await expect.element(page.getByText("No doses in this period")).toBeVisible();
    await expect
      .element(page.getByRole("heading", { name: "Current on-time streak" }))
      .toBeVisible();
    await expect.element(page.getByText("3 days with scheduled doses")).toBeVisible();
  });

  test("MPG-2: Leaflet on Anvisa opens the medicine's official leaflet", async () => {
    const openURL = vi.spyOn(Linking, "openURL");
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      before: (client) => losartana(client),
    });
    await page.getByRole("link", { name: "Leaflet on Anvisa" }).click();
    expect(openURL).toHaveBeenCalledWith(leaflet);
  });

  test("MPG-2 and MPG-4: without a catalog match or notes, the page leaves out the leaflet and the notes", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      before: (client) => losartana(client, { catalogCode: null, notes: "" }),
    });
    await expect.element(page.getByText("Every day at 8:00 AM (1 pill)")).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Last 30 days" })).toBeVisible();
    await expect.element(page.getByText("Learn about this medicine")).not.toBeInTheDocument();
    await expect.element(page.getByRole("link")).not.toBeInTheDocument();
    await expect.element(page.getByText("Notes", { exact: true })).not.toBeInTheDocument();
  });

  test("MPG-2: when Anvisa can't be reached, the leaflet link stays out of the way", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      before: async (client) => {
        await losartana(client);
        client.catalog.unreachable = true;
      },
    });
    await expect.element(page.getByText("Every day at 8:00 AM (1 pill)")).toBeVisible();
    await expect.element(page.getByText("No doses in this period")).toBeVisible();
    await expect.element(page.getByRole("link")).not.toBeInTheDocument();
  });

  test("MPG-1: the page's actions leave Refill to the page's own button", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      before: (client) => losartana(client),
    });
    await button("Actions for Losartana Potássica").click();
    await expect.element(sheet().getByRole("button", { name: "Edit" })).toBeVisible();
    expect(
      sheet()
        .getByRole("button")
        .elements()
        .map((option) => option.textContent)
        .filter(Boolean),
    ).toEqual(["Edit", "Correct stock", "Treatment limit", "Pause", "Archive", "Delete"]);
  });

  test("MPG-1: Refill and the actions open their screens, and Archive goes back", async () => {
    const { client } = await show(<MedicinePageScreen medicineId={losartanaId} />, {
      before: (client) => losartana(client),
    });
    await button("Refill").click();
    for (const action of ["Edit", "Correct stock", "Treatment limit"]) {
      await button("Actions for Losartana Potássica").click();
      await sheet().getByRole("button", { name: action, exact: true }).click();
    }
    const at = `/medicines/${losartanaId}`;
    expect(routerNavigations()).toEqual([
      `${at}/refill`,
      `${at}/edit`,
      `${at}/stock`,
      `${at}/treatment-limit`,
    ]);
    await button("Actions for Losartana Potássica").click();
    const answer = client.holdNext("archiveMedicine");
    await sheet().getByRole("button", { name: "Archive" }).click();
    expect(routerNavigations().at(-1)).toBe("back");
    answer();
    await expect.poll(() => client.listMedicines()).toMatchObject([{ status: "archived" }]);
  });

  test("MPG-1 and ADD-11: Delete asks first, then goes back", async () => {
    const { client } = await show(<MedicinePageScreen medicineId={losartanaId} />, {
      before: (client) => losartana(client),
    });
    await button("Actions for Losartana Potássica").click();
    await sheet().getByRole("button", { name: "Delete" }).click();
    await page
      .getByRole("alertdialog", { name: "Delete Losartana Potássica?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect.poll(routerNavigations).toEqual(["back"]);
    expect(await client.listMedicines()).toEqual([]);
  });

  test("SCH-11: a medicine taken when needed offers Take, which opens how many; one on a schedule doesn't", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      before: (client) =>
        client.createMedicine({
          id: losartanaId,
          name: "Dipirona",
          form: "pill",
          stock: 10,
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
        }),
    });
    await button("Take Dipirona").click();
    expect(routerNavigations()).toEqual([`/medicines/${losartanaId}/take`]);
  });

  test("SCH-11 in Portuguese: a paused medicine taken when needed has no Take until it resumes", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      locale: "pt-BR",
      before: async (client) => {
        await client.createMedicine({
          id: losartanaId,
          name: "Dipirona",
          form: "pill",
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: "2026-12-04" }],
        });
        await client.pauseMedicine(losartanaId, { until: null });
      },
    });
    await expect.element(page.getByText("Pausado", { exact: true })).toBeVisible();
    await expect.element(button("Tomar Dipirona")).not.toBeInTheDocument();
  });

  test("MPG-1 in Portuguese: a paused medicine reads in Portuguese, with the leaflet", async () => {
    setUses24hourClock(true);
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      locale: "pt-BR",
      before: async (client) => {
        await losartana(client, { notes: "Guardar longe do calor" });
        await client.pauseMedicine(losartanaId, { until: null });
      },
    });
    await expect.element(page.getByText("50 mg", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Comprimido", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Princípio ativo: losartana")).toBeVisible();
    await expect.element(page.getByText("Pausado", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Todos os dias às 08:00 (1 comprimido)")).toBeVisible();
    await expect.element(page.getByText("Guardar longe do calor")).toBeVisible();
    await expect.element(page.getByRole("link", { name: "Bula na Anvisa" })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Últimos 30 dias" })).toBeVisible();
  });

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
      await button("Actions for Losartana Potássica").click();
      await sheet().getByRole("button", { name: action, exact: true }).click();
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

  test("MPG-1 in Portuguese: the recent doses and refills read in Portuguese", async () => {
    setUses24hourClock(true);
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: seeded,
    });
    await expect.element(page.getByRole("heading", { name: "Doses recentes" })).toBeVisible();
    const doses = rowsIn("Doses recentes");
    expect(doses).toHaveLength(7);
    expect(doses).toContain("30 de nov., Não tomada, era às 08:00");
    expect(rowsIn("Reposições recentes")).toEqual([
      `2 de dez., Compra de 30 por ${price("pt-BR", 3000)}`,
    ]);
  });

  test("MPG-1: with nothing taken or bought yet, the page leaves out recent doses and refills", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      before: (client) => losartana(client),
    });
    await expect.element(page.getByRole("heading", { name: "Last 30 days" })).toBeVisible();
    await expect.element(page.getByText("Recent doses")).not.toBeInTheDocument();
    await expect.element(page.getByText("Recent refills")).not.toBeInTheDocument();
  });

  test("MPG-1: when recent doses and refills fail to load, Try again brings them back", async () => {
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await seeded(client);
        client.failNext("medicineActivity", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("Recent doses and refills didn't load.")).toBeVisible();
    await expect.element(page.getByText("Keep away from heat")).toBeVisible();
    await button("Try again").click();
    await expect.element(button("Dec 4, Taken at 8:00 AM")).toBeVisible();
  });

  test("MPG-1: offline before they load, recent doses and refills say they come back online", async () => {
    let release = () => {};
    await show(<MedicinePageScreen medicineId={losartanaId} />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await seeded(client);
        release = client.holdNext("medicineActivity");
      },
    });
    await expect.element(page.getByText("Keep away from heat")).toBeVisible();
    onlineManager.setOnline(false);
    await expect
      .element(page.getByText("Your recent doses and refills show up when you're back online."))
      .toBeVisible();
    release();
    onlineManager.setOnline(true);
    await expect.element(button("Dec 4, Taken at 8:00 AM")).toBeVisible();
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
