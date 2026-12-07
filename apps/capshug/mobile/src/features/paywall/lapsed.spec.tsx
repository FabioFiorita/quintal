import { CapshugApiError } from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import MedicinesRoute from "../../app/(tabs)/(medicines)/medicines.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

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

  test("SUB-12: Medicines keeps reading, and adding, editing, pausing or deleting opens the paywall", async () => {
    await show(<MedicinesRoute />, { before: lapsedWithLosartana, locale: "pt-BR" });
    await expect.element(page.getByText("Losartana")).toBeVisible();
    await page.getByRole("button", { name: "Adicionar remédio" }).click();
    await page.getByRole("button", { name: "Ações de Losartana" }).click();
    await page.getByRole("button", { name: "Editar" }).click();
    await page.getByRole("button", { name: "Ações de Losartana" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Pausar" }).click();
    await page.getByRole("button", { name: "Ações de Losartana" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Apagar" }).click();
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
    await page.getByRole("dialog").getByRole("button", { name: "Archive" }).click();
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
