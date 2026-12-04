import { routerNavigations } from "@quintal/mobile-testing/expo-router";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine, ScheduleInput } from "@capshug/contracts";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import TodayRoute from "../../app/(tabs)/(today)/index.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const today = "2026-12-04";

function at(hours: number, minutes = 0) {
  return new Date(2026, 11, 4, hours, minutes);
}

function clock(hours: number, minutes = 0) {
  return new Intl.DateTimeFormat("en", { timeStyle: "short" }).format(at(hours, minutes));
}

function daily(client: LocalCapshugClient, times: string[]): ScheduleInput {
  return {
    id: client.newId(),
    kind: "times",
    startsOn: today,
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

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
    schedules: [daily(client, times)],
    ...medicine,
  });
}

async function stockOf(client: LocalCapshugClient, name: string) {
  return (await client.listMedicines()).find((medicine) => medicine.name === name)?.stock;
}

const morning = ["Losartana", "Metformina", "Atenolol", "Sinvastatina"];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(0, 30));
});

afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("Capshug's Today screen", () => {
  const { show } = useTestScreen();

  test("TOD-1, TOD-4 and TOD-15: later doses fold into one line for each time, and the count says what's left", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        for (const name of morning) await add(client, name, ["08:00"]);
        for (const name of ["Omeprazol", "Clonazepam"]) await add(client, name, ["20:00"]);
        vi.setSystemTime(at(6));
      },
    });
    await expect.element(page.getByText("6 doses left today")).toBeVisible();
    const evening = page.getByRole("button", { name: `${clock(20)} · 2 medicines` });
    await expect
      .element(page.getByRole("button", { name: `${clock(8)} · 4 medicines` }))
      .toBeVisible();
    await expect.element(page.getByText("Omeprazol")).not.toBeInTheDocument();
    await evening.click();
    await expect.element(page.getByText("Omeprazol")).toBeVisible();
    await expect.element(page.getByText("Clonazepam")).toBeVisible();
    await expect.element(page.getByText("Losartana")).not.toBeInTheDocument();
  });

  test("TOD-2 and TOD-12: Took all records every dose due now, and Undo returns them with their stock", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        for (const name of morning) await add(client, name, ["08:00"]);
        vi.setSystemTime(at(8, 5));
      },
    });
    await expect.element(page.getByRole("heading", { name: "Due now" })).toBeVisible();
    await page.getByRole("button", { name: "Took all" }).click();
    await expect.element(page.getByRole("heading", { name: "Done" })).toBeVisible();
    await expect.element(page.getByText("All done for today")).toBeVisible();
    expect(page.getByText(`Taken at ${clock(8, 5)}`).elements()).toHaveLength(4);
    await expect.poll(() => stockOf(client, "Sinvastatina")).toBe(9);

    await expect.element(page.getByText("4 doses taken")).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.element(page.getByRole("button", { name: "Took all" })).toBeVisible();
    await expect.element(page.getByText("4 doses left today")).toBeVisible();
    await expect.poll(() => stockOf(client, "Sinvastatina")).toBe(10);
    await expect.element(page.getByText("4 doses taken")).not.toBeInTheDocument();
  });

  test("TOD-5 and TOD-10: Take records one dose, and a dose past 30 minutes says it's late", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"], { strength: "50 mg" });
        await add(client, "Metformina", ["08:00"]);
        vi.setSystemTime(at(8, 40));
      },
    });
    await expect.element(page.getByText(`Late, due at ${clock(8)} · 50 mg`)).toBeVisible();
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect.element(page.getByText(`Taken late, at ${clock(8, 40)} · 50 mg`)).toBeVisible();
    await expect.element(page.getByText("Losartana taken")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Take Metformina" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Took all" })).not.toBeInTheDocument();
    await expect.poll(() => stockOf(client, "Losartana")).toBe(9);
  });

  test("TOD-3: a missed dose stays under due now with Took it and Skip", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00", "14:00"]);
        vi.setSystemTime(at(14, 10));
      },
    });
    const missed = page.getByRole("heading", { name: "Missed" });
    await expect.element(missed).toBeVisible();
    await expect.element(page.getByText(`Was due at ${clock(8)}`)).toBeVisible();
    await expect.element(page.getByText(`Due at ${clock(14)}`)).toBeVisible();
    await page.getByRole("button", { name: "Took Losartana" }).click();
    const [missedDose] = (await client.day(today)).missed;
    expect(routerNavigations().at(-1)).toBe(`/doses/${missedDose?.id}/taken`);
  });

  test("TOD-6: taking more than 30 minutes early asks first, and Cancel leaves it pending", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["10:00"]);
        vi.setSystemTime(at(8));
      },
    });
    await page.getByRole("button", { name: `${clock(10)} · 1 medicine` }).click();
    await page.getByRole("button", { name: "Take Losartana" }).click();
    const asked = page.getByRole("alertdialog", { name: "Take Losartana early?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(`It's due at ${clock(10)}.`);
    await asked.getByRole("button", { name: "Cancel" }).click();
    await expect.element(page.getByText("1 dose left today")).toBeVisible();
    expect((await client.day(today)).left).toBe(1);

    await page.getByRole("button", { name: "Take Losartana" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Take now" }).click();
    await expect.element(page.getByText(`Taken early, at ${clock(8)}`)).toBeVisible();
  });

  test("TOD-7: every 8 hours, 7 h 30 min late offers to skip and use the next dose", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await client.createMedicine({
          id: client.newId(),
          name: "Paracetamol",
          form: "pill",
          stock: 10,
          schedules: [
            {
              id: client.newId(),
              kind: "interval",
              startsOn: today,
              everyHours: 8,
              first: { time: "06:00", amount: 1 },
            },
          ],
        });
        vi.setSystemTime(at(13, 30));
      },
    });
    await page.getByRole("button", { name: "Take Paracetamol" }).click();
    const asked = page.getByRole("alertdialog", { name: "Paracetamol is very late" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(
        `The next dose is at ${clock(14)}. Taking this one now puts the two close together.`,
      );
    expect(
      asked
        .getByRole("button")
        .elements()
        .map((button) => button.textContent),
    ).toEqual(["Take anyway", "Skip and use next dose", "Cancel"]);
    await asked.getByRole("button", { name: "Skip and use next dose" }).click();
    await expect.element(page.getByText("Skipped", { exact: true })).toBeVisible();
    await expect.poll(() => stockOf(client, "Paracetamol")).toBe(10);
  });

  test("TOD-8: Skip asks first, then records the dose skipped without touching stock", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(at(8));
      },
    });
    await page.getByRole("button", { name: "Skip Losartana" }).click();
    const asked = page.getByRole("alertdialog", { name: "Skip Losartana?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent("It won't count as taken, and your stock stays the same.");
    await asked.getByRole("button", { name: "Skip" }).click();
    await expect.element(page.getByText("Skipped", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Losartana skipped")).toBeVisible();
    expect((await client.day(today)).done).toMatchObject([{ status: "skipped" }]);
    expect(await stockOf(client, "Losartana")).toBe(10);
  });

  test("TOD-14: a dose with no stock left is still taken, and stock stays at 0", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Omeprazol", ["08:00"], { stock: 0 });
        vi.setSystemTime(at(8));
      },
    });
    await page.getByRole("button", { name: "Take Omeprazol" }).click();
    await expect.element(page.getByText(`Taken at ${clock(8)}`)).toBeVisible();
    await expect
      .poll(async () => (await client.day(today)).done)
      .toMatchObject([{ status: "taken" }]);
    expect(await stockOf(client, "Omeprazol")).toBe(0);
  });

  test("TOD-15: a new account shows the empty state with Add medicine", async () => {
    await show(<TodayRoute />);
    await expect.element(page.getByText("No medicines yet")).toBeVisible();
    await expect
      .element(page.getByText("Medicines you add show up here when it's time to take them."))
      .toBeVisible();
    await page.getByRole("button", { name: "Add medicine" }).click();
    expect(routerNavigations().at(-1)).toBe("/medicines/new");
  });

  test("a day with only as-needed medicines has nothing to take", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: (client) =>
        client.createMedicine({
          id: client.newId(),
          name: "Dipirona",
          form: "pill",
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: today }],
        }),
    });
    await expect.element(page.getByText("Nothing to take today")).toBeVisible();
  });

  test("offline, Take is saved for later, and Undo says it needs a connection", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(at(8, 10));
      },
    });
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    onlineManager.setOnline(false);
    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent(
        "You're offline. Doses you take are saved and sent when you're back online.",
      );
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect.element(page.getByText(`Taken at ${clock(8, 10)}`)).toBeVisible();
    expect((await client.day(today)).left).toBe(1);
    await page.getByRole("button", { name: "Undo" }).click();
    await expect
      .element(page.getByRole("alertdialog"))
      .toHaveAccessibleName("This change needs a connection. Try again when you're back online.");

    onlineManager.setOnline(true);
    await expect
      .poll(async () => (await client.day(today)).done)
      .toMatchObject([
        { status: "taken", takenAt: expect.stringMatching(at(8, 10).toISOString().slice(0, 16)) },
      ]);
  });

  test("offline before Today was ever loaded, it says so", async () => {
    onlineManager.setOnline(false);
    await show(<TodayRoute />);
    await expect
      .element(
        page.getByText("Today isn't on this phone yet. It shows up when you're back online."),
      )
      .toBeVisible();
  });

  test("a day that fails to load offers Try again", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(at(8));
        client.failNext("day", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("Today didn't load.")).toBeVisible();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
  });

  test("a long name wraps in its row, and many doses all show", async () => {
    const longName =
      "Losartana Potássica + Hidroclorotiazida 50 mg + 12,5 mg comprimidos revestidos";
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, longName, ["08:00"]);
        for (let index = 1; index <= 20; index += 1) {
          await add(client, `Medicine ${String(index).padStart(2, "0")}`, ["08:00"]);
        }
        vi.setSystemTime(at(8));
      },
    });
    await expect.element(page.getByRole("button", { name: `Take ${longName}` })).toBeVisible();
    expect(page.getByRole("button", { name: /^Take / }).elements()).toHaveLength(21);
    await expect.element(page.getByText("21 doses left today")).toBeVisible();
  });

  test("in Portuguese, the day reads in plain words", async () => {
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00", "20:00"]);
        await add(client, "Metformina", ["08:00", "20:00"]);
        vi.setSystemTime(at(8));
      },
    });
    await expect.element(page.getByText("Faltam 4 doses hoje")).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Na hora de tomar" })).toBeVisible();
    expect(page.getByText("Às 08:00").elements()).toHaveLength(2);
    await expect.element(page.getByRole("button", { name: "20:00 · 2 remédios" })).toBeVisible();
    await page.getByRole("button", { name: "Pular Losartana" }).click();
    const asked = page.getByRole("alertdialog", { name: "Pular Losartana?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent("A dose não conta como tomada, e o estoque não muda.");
    await asked.getByRole("button", { name: "Pular" }).click();
    await expect.element(page.getByText("Losartana pulado")).toBeVisible();
    await page.getByRole("button", { name: "Tomar Metformina" }).click();
    await expect.element(page.getByText("Tomado às 08:00")).toBeVisible();
    await expect.element(page.getByText("Metformina tomado")).toBeVisible();
    await expect.element(page.getByText("Faltam 2 doses hoje")).toBeVisible();
  });
});
