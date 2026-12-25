import { CapshugApiError } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import {
  routerNavigations,
  routerReplacements,
  setRouterHistory,
} from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import AccountRoute from "../../app/account/index.tsx";
import SubscribeRoute from "../../app/subscribe.tsx";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import HistoryRoute from "../../app/(tabs)/(history)/history.tsx";
import MedicinesRoute from "../../app/(tabs)/(medicines)/medicines.tsx";
import ChooseRoute from "../../app/medicines/add/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { AddMedicineFlow } from "../ai-add/flow.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

async function addLosartana(client: LocalCapshugClient) {
  await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 10,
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
  vi.setSystemTime(new Date(2026, 11, 4, 8, 5));
}

async function lapsedWithLosartana(client: LocalCapshugClient) {
  await addLosartana(client);
  client.lapse();
}

async function stock(client: LocalCapshugClient) {
  return (await client.listMedicines())[0]?.stock;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 4, 0, 30));
});

afterEach(() => {
  vi.useRealTimers();
});

async function returning(client: LocalCapshugClient, names: string[], stock = 10) {
  await client.importLegacyData({
    sourceVersion: "5.x",
    timeZone,
    badges: [],
    medicines: names.map((name) => ({
      name,
      form: "pill",
      status: "active",
      createdAt: "2026-11-01T12:00:00.000Z",
      stock,
      doses: [],
      refills: [{ quantity: 30, occurredAt: "2026-12-04T03:30:00.000Z" }],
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
    })),
  });
  client.lapse({ hadPlan: false });
  vi.setSystemTime(new Date(2026, 11, 4, 8, 5));
}

describe("returning without a plan", () => {
  const { show } = useTestScreen();
  test("SUB-6: basic tracking keeps an explicit path to restore purchases", async () => {
    const { client } = await show(<AccountRoute />, {
      before: (client) => returning(client, ["Losartana"]),
      storeHoldsPurchase: true,
    });
    const row = page.getByRole("button", { name: "Subscribe or restore purchases" });
    await expect.element(row.getByText("Free tracking for up to two medicines")).toBeVisible();
    await row.click();
    expect(routerNavigations()).toEqual(["/subscribe"]);
    expect((await client.subscription()).active).toBe(false);
  });

  test("IMP-2: closing Settings after import leaves the first-screen paywall for Today", async () => {
    setRouterHistory({ focused: true, canGoBack: false });
    await show(<SubscribeRoute />, { before: (client) => returning(client, ["Losartana"]) });
    await expect.poll(routerReplacements).toEqual(["/"]);
  });

  test("IMP-2: a paid feature can still show plans over imported medicines", async () => {
    setRouterHistory({ focused: true, canGoBack: true });
    await show(<SubscribeRoute />, { before: (client) => returning(client, ["Losartana"]) });
    await expect.element(page.getByText("Losartana")).toBeVisible();
    expect(routerNavigations()).toEqual([]);
  });

  test("IMP-2: Today keeps Take and Undo after importing", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: (client) => returning(client, ["Losartana"]),
    });
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect.poll(() => stock(client)).toBe(9);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => stock(client)).toBe(10);
    expect(routerNavigations()).toEqual([]);
  });

  test("IMP-2: a medicine is added by hand, never with AI, and a refill opens the paywall", async () => {
    await show(
      <AddMedicineFlow>
        <ChooseRoute />
        <MedicinesRoute />
      </AddMedicineFlow>,
      { before: (client) => returning(client, ["Losartana"], 2) },
    );
    await expect.element(page.getByRole("textbox", { name: "Name", exact: true })).toBeVisible();
    await expect.element(page.getByText("Photo of box or prescription")).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Refill" }).click();
    expect(routerNavigations()).toEqual(["/subscribe"]);
  });

  test("IMP-2: a past refill opens the paywall instead of its page", async () => {
    await show(<HistoryRoute />, {
      timeZone: () => timeZone,
      before: (client) => returning(client, ["Losartana"]),
    });
    await page.getByRole("button", { name: /Losartana, Bought 30/ }).click();
    expect(routerNavigations()).toEqual(["/subscribe"]);
  });

  test("IMP-2: archiving down to two unlocks editing but keeps a third medicine paid", async () => {
    const { client } = await show(<MedicinesRoute />, {
      locale: "pt-BR",
      before: (client) => returning(client, ["Losartana", "Aspirina", "Dipirona"]),
    });
    const actions = page.getByRole("button", { name: "Ações de Losartana" });
    await actions.click();
    await page.getByRole("button", { name: "Editar" }).click();
    expect(routerNavigations()).toEqual(["/subscribe"]);
    await page.getByRole("button", { name: "Ações de Aspirina" }).click();
    await page.getByRole("menu").getByRole("button", { name: "Arquivar" }).click();
    await expect
      .element(page.getByRole("button", { name: "Ações de Aspirina" }))
      .not.toBeInTheDocument();
    await page.getByRole("button", { name: "Adicionar remédio" }).click();
    await actions.click();
    await page.getByRole("button", { name: "Editar" }).click();
    const medicines = await client.listMedicines();
    expect(medicines).toHaveLength(3);
    expect(routerNavigations()).toEqual([
      "/subscribe",
      "/subscribe",
      `/medicines/${medicines.find((m) => m.name === "Losartana")?.id}/edit`,
    ]);
  });
});

describe("when the subscription ends", () => {
  const { show } = useTestScreen();

  test("SUB-12: Today keeps reading, names the day reminders stop, and Take opens the paywall", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: lapsedWithLosartana,
    });
    await expect.element(page.getByText("Your subscription ended")).toBeVisible();
    await expect
      .element(
        page.getByText(
          "Reminders stop on January 3. Subscribe again to mark doses as taken or change your medicines.",
        ),
      )
      .toBeVisible();
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await page.getByRole("button", { name: "Skip Losartana" }).click();
    await page.getByRole("button", { name: "Subscribe" }).click();
    expect(routerNavigations()).toEqual(["/subscribe", "/subscribe", "/subscribe"]);
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect(await stock(client)).toBe(10);
  });

  test("SUB-12: an account that never had a plan reads that it has none yet, never that one ended", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await addLosartana(client);
        client.lapse({ hadPlan: false });
      },
    });
    await expect.element(page.getByText("You don't have a plan yet")).toBeVisible();
    await expect
      .element(
        page.getByText("Reminders keep coming until January 3. Subscribe to keep them after that."),
      )
      .toBeVisible();
    await expect.element(page.getByText("Your subscription ended")).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Subscribe", exact: true }).click();
    expect(routerNavigations()).toEqual(["/subscribe"]);
  });

  test("SUB-12: Medicines keeps reading, and adding, editing, pausing or deleting opens the paywall", async () => {
    await show(<MedicinesRoute />, { before: lapsedWithLosartana, locale: "pt-BR" });
    await expect.element(page.getByText("Losartana")).toBeVisible();
    await page.getByRole("button", { name: "Adicionar remédio" }).click();
    await page.getByRole("button", { name: "Ações de Losartana" }).click();
    await page.getByRole("button", { name: "Editar" }).click();
    await page.getByRole("button", { name: "Ações de Losartana" }).click();
    await page.getByRole("menu").getByRole("button", { name: "Pausar" }).click();
    await page.getByRole("button", { name: "Ações de Losartana" }).click();
    await page.getByRole("menu").getByRole("button", { name: "Apagar" }).click();
    expect(routerNavigations()).toEqual(["/subscribe", "/subscribe", "/subscribe", "/subscribe"]);
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
  });

  test("SUB-12: once the stop date has passed, Today says reminders have stopped", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await lapsedWithLosartana(client);
        vi.setSystemTime(new Date(2027, 0, 4, 9, 0));
      },
    });
    await expect
      .element(
        page.getByText(
          "Reminders have stopped. Subscribe again to get them back, mark doses as taken or change your medicines.",
        ),
      )
      .toBeVisible();
  });

  test("SUB-12: a Today read before the plan ended makes no claim about reminders", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: addLosartana,
    });
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    client.lapse();
    client.holdNext("day");
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect.poll(routerNavigations).toEqual(["/subscribe"]);
    await expect.element(page.getByText("Your subscription ended")).toBeVisible();
    await expect
      .element(
        page.getByText("Subscribe again to mark doses as taken or change your medicines.", {
          exact: true,
        }),
      )
      .toBeVisible();
    await expect
      .element(page.getByText(/Reminders (stop on|have stopped)/))
      .not.toBeInTheDocument();
  });

  test("a subscription that ends while Today is open opens the paywall on the next change", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: addLosartana,
    });
    await expect.element(page.getByText("Your subscription ended")).not.toBeInTheDocument();
    client.lapse();
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect.poll(routerNavigations).toEqual(["/subscribe"]);
    await expect.element(page.getByText("Your subscription ended")).toBeVisible();
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect(await stock(client)).toBe(10);
  });

  test("SUB-8: when the subscription can't be checked, a change says so and never opens the paywall", async () => {
    const { client } = await show(<MedicinesRoute />, { before: addLosartana });
    client.failNext(
      "archiveMedicine",
      new CapshugApiError(503, { error: "subscription_check_failed" }),
    );
    await page.getByRole("button", { name: "Actions for Losartana" }).click();
    await page.getByRole("menu").getByRole("button", { name: "Archive" }).click();
    await expect
      .element(
        page.getByRole("alertdialog", {
          name: "Capshug couldn't check your subscription just now. Try again.",
        }),
      )
      .toBeVisible();
    expect(routerNavigations()).toEqual([]);
  });
});
