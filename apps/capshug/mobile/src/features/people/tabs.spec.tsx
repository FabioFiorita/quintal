import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { Linking } from "react-native";
import { page } from "vitest/browser";
import HistoryRoute from "../../app/(tabs)/(history)/history.tsx";
import MedicinesRoute from "../../app/(tabs)/(medicines)/medicines.tsx";
import ReportsRoute from "../../app/(tabs)/(reports)/reports.tsx";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";
import { useOpenPushes } from "../reminders/open-pushes.ts";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const here = { timeZone: () => timeZone };
const today = "2026-12-04";
const at = (hours: number, minutes = 0) => new Date(2026, 11, 4, hours, minutes);
const button = (name: string) => page.getByRole("button", { name, exact: true });
const heading = (name: string) => page.getByRole("heading", { name, exact: true });

function add(
  client: LocalCapshugClient,
  name: string,
  times: string[],
  medicine: Partial<CreateMedicine> = {},
) {
  return client.createMedicine({
    id: client.newId(),
    name,
    form: "pill",
    stock: 10,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: today,
        times: times.map((time) => ({ time, amount: 1 })),
        every: 1,
        unit: "day",
      },
    ],
    ...medicine,
  });
}

async function household(client: LocalCapshugClient) {
  await add(client, "Omeprazol", ["08:00"]);
  const mother = await client.createPerson({ id: client.newId(), name: "Mãe" });
  await client.createPerson({ id: client.newId(), name: "Pedro" });
  await add(client, "Losartana", ["08:00"], { personId: mother.id });
  await add(client, "Metformina", ["08:00", "20:00"], { personId: mother.id });
}

async function stocks(client: LocalCapshugClient) {
  const medicines = await client.listMedicines();
  return Object.fromEntries(medicines.map(({ name, stock }) => [name, stock]));
}

describe("PPL-2: the tabs with several people in one account", () => {
  const { show } = useTestScreen();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(at(7));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function morning(client: LocalCapshugClient) {
    await household(client);
    vi.setSystemTime(at(8, 4));
  }

  test("Today opens on everyone, one card per person, and Took all takes only that person's doses", async () => {
    const { client } = await show(<TodayRoute />, { ...here, before: morning });
    await expect.element(button("Everyone")).toBeVisible();
    await expect.element(heading("Me")).toBeVisible();
    await expect.element(heading("Mãe")).toBeVisible();
    await expect.element(heading("Pedro")).not.toBeInTheDocument();
    await expect.element(heading("Due now")).not.toBeInTheDocument();
    await expect.element(button("Snooze, Me")).toBeVisible();
    await expect.element(button("Snooze, Mãe")).toBeVisible();
    await button("Took all, Mãe").click();
    await expect.element(heading("Mãe")).not.toBeInTheDocument();
    await expect.element(heading("Me")).toBeVisible();
    await expect.poll(() => stocks(client)).toEqual({ Losartana: 9, Metformina: 9, Omeprazol: 10 });
  });

  test("the same medicine for two people is recorded only for the one tapped, and Undo names them", async () => {
    const { client } = await show(<TodayRoute />, {
      ...here,
      before: async (local) => {
        await add(local, "Losartana", ["08:00"]);
        const mother = await local.createPerson({ id: local.newId(), name: "Mãe" });
        await add(local, "Losartana", ["08:00"], { personId: mother.id, stock: 30 });
        vi.setSystemTime(at(8, 4));
      },
    });
    await expect
      .element(page.getByRole("button", { name: "Open Losartana, Mãe", exact: false }))
      .toBeVisible();
    await button("Take Losartana, Mãe").click();
    await expect.element(page.getByText("Mãe took Losartana")).toBeVisible();
    await expect
      .poll(async () =>
        (await client.listMedicines())
          .map(({ stock }) => stock)
          .toSorted((left, right) => (left ?? 0) - (right ?? 0)),
      )
      .toEqual([10, 29]);
    await expect.element(button("Take Losartana, Me")).toBeVisible();
    await expect.element(button("Losartana, Mãe, Taken at 8:04 AM")).toBeVisible();
  });

  test("later times name each person, and tapping a name shows only that person's day", async () => {
    await show(<TodayRoute />, { ...here, before: morning });
    await expect.element(button("8:00 PM, Mãe, 1 medicine")).toBeVisible();
    await button("Me").click();
    await expect.element(heading("Due now")).toBeVisible();
    await expect.element(button("Mãe, has a dose due")).toBeVisible();
    await expect.element(button("Take Omeprazol")).toBeVisible();
    await expect.element(button("Take Losartana")).not.toBeInTheDocument();
    await expect.element(button("8:00 PM, 1 medicine")).not.toBeInTheDocument();

    await button("Pedro").click();
    await expect.element(page.getByText("No medicines for Pedro")).toBeVisible();
    await button("Everyone").click();
    await expect.element(heading("Mãe")).toBeVisible();
  });

  test("one person's day leaves out the others' as-needed medicines and taken doses", async () => {
    await show(<TodayRoute />, {
      ...here,
      before: async (local) => {
        await add(local, "Omeprazol", ["08:00"]);
        const { id: personId } = await local.createPerson({ id: local.newId(), name: "Mãe" });
        await add(local, "Losartana", ["08:00"], { personId });
        const schedules = () => [
          { id: local.newId(), kind: "as_needed", startsOn: today } as const,
        ];
        await add(local, "Dipirona", [], { personId, schedules: schedules() });
        await add(local, "Dorflex", [], { schedules: schedules() });
        vi.setSystemTime(at(8, 4));
      },
    });
    await button("Take Losartana, Mãe").click();
    const taken = page.getByRole("button", { name: /Losartana.*Taken at/ });
    await expect.element(taken).toBeVisible();
    await expect.element(page.getByText("Dipirona")).toBeVisible();
    await button("Me").click();
    await expect.element(button("Take Dorflex")).toBeVisible();
    await expect.element(taken).not.toBeInTheDocument();
    await expect.element(page.getByText("Dipirona")).not.toBeInTheDocument();
  });

  test("tapping a dose reminder opens Today on everyone, so it shows the dose it was about", async () => {
    const opened = vi.spyOn(Linking, "openURL");
    function TodayWithReminders() {
      useOpenPushes();
      return <TodayRoute />;
    }
    const { notifications } = await show(<TodayWithReminders />, { ...here, before: morning });
    for (const kind of ["doses_due", "doses_follow_up"] as const) {
      await button("Me").click();
      await expect.element(heading("Due now")).toBeVisible();
      await notifications.respond("expo.modules.notifications.actions.DEFAULT", {
        kind,
        dueAt: at(8).toISOString(),
        doses: [{ id: "00000000-0000-4000-8000-000000000001", version: 1 }],
      });
      await expect.element(heading("Mãe")).toBeVisible();
    }
    expect(opened.mock.calls).toEqual([["capshug://(tabs)/(today)"], ["capshug://(tabs)/(today)"]]);
  });

  test("another person's times are read on their own clock", async () => {
    await show(<TodayRoute />, {
      ...here,
      before: async (local) => {
        await add(local, "Omeprazol", ["21:00"]);
        const son = await local.createPerson({
          id: local.newId(),
          name: "Pedro",
          timeZone: "America/New_York",
        });
        await add(local, "Ritalina", ["15:00"], { personId: son.id });
      },
    });
    await expect.element(button("3:00 PM, Pedro, 1 medicine")).toBeVisible();
  });

  test("Medicines opens on the first person with medicines and shows one person at a time", async () => {
    await show(<MedicinesRoute />, { ...here, before: morning });
    await expect.element(page.getByText("Omeprazol")).toBeVisible();
    await expect.element(page.getByText("Metformina")).not.toBeInTheDocument();
    await button("Mãe").click();
    await expect.element(page.getByText("Metformina")).toBeVisible();
    await expect.element(page.getByText("Omeprazol")).not.toBeInTheDocument();
    await button("Pedro").click();
    await expect.element(page.getByText("No medicines for Pedro")).toBeVisible();
  });

  test("with many people, the name of the person shown is on the screen", async () => {
    await show(<MedicinesRoute />, {
      ...here,
      before: async (local) => {
        await household(local);
        await local.createPerson({
          id: local.newId(),
          name: "Maria Aparecida dos Santos Oliveira",
        });
        const last = await local.createPerson({
          id: local.newId(),
          name: "João Pedro Ferreira da Silva Neto",
        });
        for (const { id, version } of await local.listMedicines()) {
          await local.updateMedicine(id, { version, personId: last.id });
        }
      },
    });
    await expect.element(page.getByText("Metformina")).toBeVisible();
    await expect.element(button("João Pedro Ferreira da Silva Neto")).toBeInViewport();
    await expect.element(button("Me")).not.toBeInViewport();
  });

  test("History shows only the chosen person's doses", async () => {
    await show(<HistoryRoute />, { ...here, before: morning });
    await expect.element(page.getByText("Omeprazol")).toBeVisible();
    await expect.element(page.getByText("Losartana")).not.toBeInTheDocument();
    await button("Mãe").click();
    await expect.element(page.getByText("Losartana")).toBeVisible();
    await expect.element(page.getByText("Omeprazol")).not.toBeInTheDocument();
  });

  test("Progress asks for the chosen person's numbers, and achievements stay with the account holder", async () => {
    const { client } = await show(<ReportsRoute />, { ...here, before: morning });
    const rhythm = vi.spyOn(client, "rhythm");
    const report = vi.spyOn(client, "report");
    const [self, mother] = await client.people();
    await expect.element(heading("Achievements")).toBeVisible();
    await button("Mãe").click();
    await expect.element(button("Rhythm")).toBeVisible();
    await expect.element(heading("Achievements")).not.toBeInTheDocument();
    expect(rhythm.mock.calls.at(-1)?.[1]).toBe(mother?.id);
    await button("Report").click();
    await expect.poll(() => report.mock.calls.at(-1)?.[0]).toMatchObject({ personId: mother?.id });
    await expect.element(button("Medicine, All medicines")).toBeVisible();
    await button("Me").click();
    await expect.poll(() => report.mock.calls.at(-1)?.[0]).toMatchObject({ personId: self?.id });
  });

  test("Your rhythm says when another person has no doses yet", async () => {
    await show(<ReportsRoute />, { ...here, before: morning });
    await button("Pedro").click();
    await expect.element(heading("No doses logged yet")).toBeVisible();
    await expect.element(heading("Achievements")).not.toBeInTheDocument();
  });

  test("someone alone sees their medicines even when the list of people doesn't load", async () => {
    await show(<TodayRoute />, {
      ...here,
      before: async (local) => {
        await add(local, "Omeprazol", ["08:00"]);
        vi.setSystemTime(at(8, 4));
        vi.spyOn(local, "people").mockReturnValue(new Promise(() => undefined));
      },
    });
    await expect.element(button("Take Omeprazol")).toBeVisible();
  });

  test("with one person there are no names", async () => {
    const { client } = await show(<TodayRoute />, {
      ...here,
      before: async (local) => {
        await add(local, "Omeprazol", ["08:00"]);
        vi.setSystemTime(at(8, 4));
      },
    });
    await expect.element(heading("Due now")).toBeVisible();
    await expect.element(button("Everyone")).not.toBeInTheDocument();
    expect(await client.people()).toHaveLength(1);
  });
});
