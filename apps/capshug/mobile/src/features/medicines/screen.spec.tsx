import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine, ScheduleInput } from "@capshug/contracts";
import { setPlatform } from "@quintal/mobile-testing/react-native";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import MedicinesRoute from "../../app/(tabs)/(medicines)/medicines.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const today = "2026-12-04";

function daily(client: LocalCapshugClient, amount = 1): ScheduleInput {
  return {
    id: client.newId(),
    kind: "times",
    startsOn: today,
    times: [{ time: "08:00", amount }],
    every: 1,
    unit: "day",
  };
}

function add(
  client: LocalCapshugClient,
  medicine: Omit<CreateMedicine, "id" | "schedules"> & {
    id?: string;
    schedules?: CreateMedicine["schedules"];
  },
) {
  return client.createMedicine({
    id: client.newId(),
    schedules: [daily(client)],
    ...medicine,
  });
}

function card(name: string) {
  return page.getByRole("button", { name: `Options for ${name}` });
}

afterEach(() => {
  setPlatform("ios");
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("Capshug's Medicines screen", () => {
  const { show } = useTestScreen();

  test("PLT-13: a screen reader reads a pack's row once, with the medicine's name first", async () => {
    await show(<MedicinesRoute />, {
      before: async (client) => {
        const made = await add(client, {
          name: "Losartana",
          strength: "50 mg",
          form: "pill",
          stock: 10,
        });
        await client.recordStock(made.id, { id: client.newId(), kind: "adjust", count: 9 });
      },
    });
    await expect
      .element(
        page.getByRole("button", {
          name: "Losartana, 50 mg, 9 of 10 pills left, Stock runs out in 9 days",
          exact: true,
        }),
      )
      .toBeInTheDocument();
  });

  test.each([
    { platform: "ios", opens: "menu" },
    { platform: "android", opens: "dialog" },
  ] as const)(
    "MED-6: pauses and resumes from the pack's actions, and archive takes it off the list, on $platform",
    async ({ platform, opens }) => {
      setPlatform(platform);
      const { client } = await show(<MedicinesRoute />, {
        before: (client) => add(client, { name: "Clonazepam", form: "pill", stock: 20 }),
      });
      await card("Clonazepam").click();
      const sheet = page.getByRole(opens);
      expect(
        sheet
          .getByRole("button")
          .elements()
          .map((button) => button.textContent)
          .filter(Boolean),
      ).toEqual([
        "Edit",
        "Refill",
        "Correct stock",
        "Treatment limit",
        "Pause",
        "Archive",
        "Delete",
      ]);
      await sheet.getByRole("button", { name: "Pause" }).click();
      await page
        .getByRole("alertdialog", { name: "Pause Clonazepam?" })
        .getByRole("button", { name: "Until I resume" })
        .click();
      await expect.element(page.getByText("Paused", { exact: true })).toBeVisible();
      await expect.element(page.getByText("20 of 20 pills left", { exact: true })).toBeVisible();

      await card("Clonazepam").click();
      await page.getByRole(opens).getByRole("button", { name: "Resume" }).click();
      await expect.element(page.getByText("Stock runs out in 20 days")).toBeVisible();

      await card("Clonazepam").click();
      await page.getByRole(opens).getByRole("button", { name: "Archive" }).click();
      await expect.element(page.getByText("No medicines yet")).toBeVisible();
      expect(await client.listMedicines()).toMatchObject([
        { name: "Clonazepam", status: "archived" },
      ]);
    },
  );

  test("MED-1: with a box put away, the pack counts both boxes and says there's one more", async () => {
    await show(<MedicinesRoute />, {
      before: (client) => add(client, { name: "Losartana", form: "pill", stock: 44, boxSize: 30 }),
    });
    await expect.element(page.getByText("+1 box", { exact: true })).toBeVisible();
    await expect.element(page.getByText("44 pills left", { exact: true })).toBeVisible();
  });

  test("LIF-1: a pause with an end says the day and time it ends", async () => {
    await show(<MedicinesRoute />, {
      before: async (client) => {
        const { id } = await add(client, { name: "Clonazepam", form: "pill", stock: 20 });
        await client.pauseMedicine(id, { until: new Date(2099, 11, 5, 8).toISOString() });
      },
    });
    await expect.element(page.getByText(/^Paused until Dec 5 at 8:00\sAM$/)).toBeVisible();
  });

  test("MED-6: a swipe deletes after asking, in Portuguese", async () => {
    const { client } = await show(<MedicinesRoute />, {
      locale: "pt-BR",
      before: (client) => add(client, { name: "Losartana", form: "pill", stock: 20 }),
    });
    await page.getByRole("button", { name: "Apagar", exact: true }).click();
    const asked = page.getByRole("alertdialog", { name: "Apagar Losartana?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        "As doses, reposições e o histórico dele também são apagados. Não dá para desfazer.",
      );
    await asked.getByRole("button", { name: "Apagar" }).click();
    await expect.element(page.getByText("Nenhum remédio ainda")).toBeVisible();
    expect(await client.listMedicines()).toEqual([]);
  });

  test("MED-6: a swipe archives", async () => {
    const { client } = await show(<MedicinesRoute />, {
      before: (client) => add(client, { name: "Losartana", form: "pill" }),
    });
    await page.getByRole("button", { name: "Archive", exact: true }).click();
    await expect.poll(() => client.listMedicines()).toMatchObject([{ status: "archived" }]);
  });

  test("offline, the list stays and a change that needs a connection says so", async () => {
    const { client } = await show(<MedicinesRoute />, {
      before: (client) => add(client, { name: "Losartana", form: "pill", stock: 20 }),
    });
    await expect.element(card("Losartana")).toBeVisible();
    onlineManager.setOnline(false);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You're offline. Refills and other changes need a connection.");
    await card("Losartana").click();
    await page.getByRole("menu").getByRole("button", { name: "Archive" }).click();
    await expect
      .element(page.getByRole("alertdialog"))
      .toHaveAccessibleName("This change needs a connection. Try again when you're back online.");
    await expect.element(card("Losartana")).toBeVisible();
    expect(await client.listMedicines()).toMatchObject([{ status: "active" }]);
  });
});
