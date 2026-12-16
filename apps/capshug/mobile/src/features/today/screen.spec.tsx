import AccountRoute from "../../app/account/index.tsx";
import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import {
  CapshugApiError,
  useCapshugClient,
  useCreateMedicine,
  useTakeAsNeeded,
} from "@capshug/client";
import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine, ScheduleInput } from "@capshug/contracts";
import { focusManager, onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { setUses24hourClock } from "@quintal/mobile-testing/expo-localization";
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

function insulin(client: LocalCapshugClient, amount: number): ScheduleInput {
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

function asNeeded(client: LocalCapshugClient, name: string) {
  return client.createMedicine({
    id: client.newId(),
    name,
    form: "pill",
    stock: 10,
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: today }],
  });
}

function letTimersRun() {
  vi.useFakeTimers({
    toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"],
    shouldAdvanceTime: true,
  });
}

function hoursBehind(zone: string) {
  const wallClock = (inZone: string) =>
    Date.parse(at(12).toLocaleString("en-US", { timeZone: inZone }));
  return (wallClock(timeZone) - wallClock(zone)) / 3_600_000;
}

const away = ["America/New_York", "Pacific/Honolulu", "Asia/Kolkata", "Pacific/Pago_Pago"].find(
  (zone) => hoursBehind(zone) >= 1 && hoursBehind(zone) <= 12,
);
if (away === undefined) throw new Error("No test zone is 1 to 12 hours behind this machine.");

function dueNow() {
  return page.getByRole("heading", { name: "Due now" });
}

function appReturns(time?: Date) {
  if (time) vi.setSystemTime(time);
  focusManager.setFocused(false);
  focusManager.setFocused(true);
}

async function stockOf(client: LocalCapshugClient, name: string) {
  return (await client.listMedicines()).find((medicine) => medicine.name === name)?.stock;
}

const morning = ["Losartana", "Metformina", "Atenolol", "Sinvastatina"];

async function takeLosartanaAndSkipMetformina(client: LocalCapshugClient) {
  await add(client, "Losartana", ["08:00"]);
  await add(client, "Metformina", ["08:00"]);
  vi.setSystemTime(at(8));
  const [losartana, metformina] = (await client.day(today)).groups.flatMap(({ doses }) => doses);
  const versions = (dose: typeof losartana) => ({
    doses: [{ id: dose!.id, version: dose!.version }],
  });
  await client.takeDoses(versions(losartana));
  await client.skipDoses(versions(metformina));
  return { taken: losartana!.id, skipped: metformina!.id };
}

function AddLosartana() {
  const client = useCapshugClient();
  const create = useCreateMedicine();
  return (
    <button
      type="button"
      onClick={() =>
        create.mutate({
          id: client.newId(),
          name: "Losartana",
          form: "pill",
          stock: 10,
          schedules: [
            {
              id: client.newId(),
              kind: "times",
              startsOn: today,
              times: ["08:00", "14:00", "20:00"].map((time) => ({ time, amount: 1 })),
              every: 1,
              unit: "day",
            },
          ],
        })
      }
    >
      Add Losartana
    </button>
  );
}

function TakeTwoNow({ medicineId }: { medicineId: () => string }) {
  const client = useCapshugClient();
  const take = useTakeAsNeeded();
  return (
    <button
      type="button"
      onClick={() =>
        take.mutate({
          medicineId: medicineId(),
          dose: { id: client.newId(), amount: 2, takenAt: at(8, 10).toISOString() },
        })
      }
    >
      Take 2 now
    </button>
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(at(0, 30));
});

afterEach(() => {
  onlineManager.setOnline(true);
  focusManager.setFocused(undefined);
  vi.useRealTimers();
});

describe("Capshug's Today screen", () => {
  const { show } = useTestScreen();

  test.each(["Take", "Skip"])(
    "Undo after %s reopens yesterday's dose before the reply arrives after midnight",
    async (action) => {
      const { client } = await show(<TodayRoute />, {
        timeZone: () => timeZone,
        before: async (client) => {
          await add(client, "Losartana", ["23:45"]);
          vi.setSystemTime(at(24, 10));
        },
      });
      await expect.element(dueNow()).toBeVisible();
      await page
        .getByRole("button", { name: `${action} Losartana` })
        .first()
        .click();
      if (action === "Skip")
        await page.getByRole("alertdialog").getByRole("button", { name: "Skip" }).click();
      await expect
        .poll(async () => (await client.day(today)).done)
        .toMatchObject([{ status: action === "Take" ? "taken" : "skipped" }]);
      await expect.element(dueNow()).not.toBeInTheDocument();
      const release = client.holdNext("undoDoses");
      await page.getByRole("button", { name: "Undo" }).click();
      try {
        await expect.element(dueNow()).toBeVisible();
      } finally {
        release();
      }
      await expect.poll(async () => (await client.day(today)).done).toEqual([]);
      expect(await stockOf(client, "Losartana")).toBe(10);
    },
  );

  test("TOD-1, TOD-4 and TOD-15: later doses fold into one line for each time, under the date alone", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        for (const name of morning) await add(client, name, ["08:00"]);
        for (const name of ["Omeprazol", "Clonazepam"]) await add(client, name, ["20:00"]);
        vi.setSystemTime(at(6));
      },
    });
    await expect.element(page.getByText("Friday, December 4")).toBeVisible();
    await expect.element(page.getByText(/left today/)).not.toBeInTheDocument();
    const morningLine = page.getByRole("button", { name: `${clock(8)}, 4 medicines` });
    const evening = page.getByRole("button", { name: `${clock(20)}, 2 medicines` });
    await expect.element(page.getByText("Losartana")).toBeVisible();
    await expect.element(page.getByText("Omeprazol")).not.toBeInTheDocument();
    await evening.click();
    await expect.element(page.getByText("Omeprazol")).toBeVisible();
    await expect.element(page.getByText("Clonazepam")).toBeVisible();
    await morningLine.click();
    await expect.element(page.getByText("Losartana")).not.toBeInTheDocument();
    await expect.element(page.getByText("Omeprazol")).toBeVisible();
  });

  test("SCH-15: when Today opens after the phone's zone changed, it tells the server and a 20:00 dose comes due at 20:00 on the phone's clock", async () => {
    const phone = { timeZone: away };
    const { client } = await show(<TodayRoute />, {
      timeZone: () => phone.timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["20:00"]);
        vi.setSystemTime(at(7));
        phone.timeZone = timeZone;
      },
    });
    await expect.poll(async () => (await client.day(today)).timeZone).toBe(timeZone);

    appReturns(at(20, 1));

    await expect.element(dueNow()).toBeVisible();
    await expect.element(page.getByText("Losartana").first()).toBeVisible();
  });

  test("SCH-15: when the app comes back after the phone's zone changed, Today follows it", async () => {
    const phone = { timeZone: away };
    const { client } = await show(<TodayRoute />, {
      timeZone: () => phone.timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["20:00"]);
        vi.setSystemTime(at(7));
      },
    });
    await expect.element(page.getByText("Losartana").first()).toBeVisible();

    phone.timeZone = timeZone;
    appReturns(at(7, 1));
    await expect.poll(async () => (await client.day(today)).timeZone).toBe(timeZone);
    appReturns(at(20, 1));

    await expect.element(dueNow()).toBeVisible();
    await expect.element(page.getByText("Losartana").first()).toBeVisible();
  });

  test("SCH-15: a failed follow is reported, Today keeps the old zone, and the next return follows", async () => {
    const phone = { timeZone: away };
    const { client, reported } = await show(<TodayRoute />, {
      timeZone: () => phone.timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["20:00"]);
        vi.setSystemTime(at(7));
      },
    });
    await expect.element(page.getByText("Losartana").first()).toBeVisible();
    client.failNext("followTimeZone", new Error("The connection dropped."));

    phone.timeZone = timeZone;
    appReturns(at(7, 1));
    await expect
      .poll(reported)
      .toEqual([{ message: "The connection dropped.", where: "app", fatal: false }]);
    expect((await client.day(today)).timeZone).toBe(away);

    appReturns(at(7, 2));
    await expect.poll(async () => (await client.day(today)).timeZone).toBe(timeZone);
    appReturns(at(20, 1));

    await expect.element(dueNow()).toBeVisible();
    await expect.element(page.getByText("Losartana").first()).toBeVisible();
  });

  test("SCH-15: without a follow, the same 20:00 dose isn't due yet at 20:01 on the phone's clock", async () => {
    await show(<TodayRoute />, {
      timeZone: () => away,
      before: async (client) => {
        await add(client, "Losartana", ["20:00"]);
        vi.setSystemTime(at(20, 1));
      },
    });

    await expect.element(page.getByText("Losartana").first()).toBeVisible();
    await expect.element(dueNow()).not.toBeInTheDocument();
  });

  test("the day Today shows is written under the title", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["20:00"]);
        vi.setSystemTime(at(8));
      },
    });
    await expect.element(page.getByText("Friday, December 4")).toBeVisible();
  });

  test("when the account's zone is still behind the phone's, the date is the phone's day, the same day as the doses", async () => {
    await show(<TodayRoute />, {
      timeZone: () => away,
      before: async (client) => {
        await add(client, "Losartana", ["20:00"], {
          schedules: [{ ...daily(client, ["20:00"]), startsOn: "2026-12-05" }],
        });
        vi.setSystemTime(new Date(2026, 11, 5, 0, 30));
      },
    });
    await expect.element(page.getByText("Saturday, December 5")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
  });

  test("a single later dose shows open, and tapping its time closes and reopens it", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Omeprazol", ["20:00"]);
        vi.setSystemTime(at(6));
      },
    });
    const evening = page.getByRole("button", { name: `${clock(20)}, 1 medicine` });
    await expect.element(page.getByRole("button", { name: "Take Omeprazol" })).toBeVisible();
    await evening.click();
    await expect
      .element(page.getByRole("button", { name: "Take Omeprazol" }))
      .not.toBeInTheDocument();
    await evening.click();
    await expect.element(page.getByRole("button", { name: "Take Omeprazol" })).toBeVisible();
  });

  test("TOD-4: in an open later time, a dose's amount sits at the end of its name's line", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Omeprazol", ["20:00"], {
          schedules: [
            {
              id: client.newId(),
              kind: "times",
              startsOn: today,
              times: [{ time: "20:00", amount: 2 }],
              every: 1,
              unit: "day",
            },
          ],
        });
        vi.setSystemTime(at(6));
      },
    });
    await expect.element(page.getByRole("button", { name: "Take Omeprazol" })).toBeVisible();
    const amount = page.getByText("2 at once", { exact: true }).element();
    const name = page.getByText("Omeprazol", { exact: true }).element();
    const line = amount.parentElement!;
    expect(line.contains(name)).toBe(true);
    expect(line.classList.contains("flex-row")).toBe(true);
  });

  test("five later doses across times all show open", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        for (const name of ["Losartana", "Metformina"]) await add(client, name, ["08:00"]);
        for (const name of ["Atenolol", "Sinvastatina"]) await add(client, name, ["14:00"]);
        await add(client, "Omeprazol", ["20:00"]);
        vi.setSystemTime(at(6));
      },
    });
    for (const name of ["Losartana", "Metformina", "Atenolol", "Sinvastatina", "Omeprazol"]) {
      await expect.element(page.getByRole("button", { name: `Take ${name}` })).toBeVisible();
    }
  });

  test("more than five later doses stay closed while something is due now", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Clonazepam", ["06:00"]);
        for (const name of morning) await add(client, name, ["08:00"]);
        for (const name of ["Omeprazol", "Vitamina D"]) await add(client, name, ["20:00"]);
        vi.setSystemTime(at(6));
      },
    });
    await expect.element(page.getByRole("heading", { name: "Due now" })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: `${clock(8)}, 4 medicines` }))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: `${clock(20)}, 2 medicines` }))
      .toBeVisible();
    expect(page.getByRole("button", { name: "Take Losartana" }).elements()).toHaveLength(0);
    expect(page.getByRole("button", { name: "Take Omeprazol" }).elements()).toHaveLength(0);
  });

  test("Undo during Took all leaves another device's earlier Take alone", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        for (const name of morning) await add(client, name, ["08:00"]);
        vi.setSystemTime(at(8, 5));
      },
    });
    await expect.element(page.getByRole("button", { name: "Took all" })).toBeVisible();
    const [dose] = (await client.day(today)).groups.flatMap((group) => group.doses);
    if (!dose) throw new Error("missing dose");
    const release = client.holdNext("takeDoses");
    await page.getByRole("button", { name: "Took all" }).click();
    await page.getByRole("button", { name: "Undo" }).click();
    await client.takeDoses({
      doses: [{ id: dose.id, version: dose.version }],
      takenAt: at(8, 5).toISOString(),
    });
    release();
    await expect
      .poll(
        async () =>
          (await client.day(today)).groups
            .flatMap((group) => group.doses)
            .filter((d) => d.version === 3).length,
      )
      .toBe(3);
    expect((await client.day(today)).done).toMatchObject([{ id: dose.id, status: "taken" }]);
  });

  test("PLT-13: Take and Skip distinguish different strengths of the same medicine", async () => {
    const strengths = ["25 mg", "50 mg"];
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        for (const strength of strengths) await add(client, "Losartana", ["08:00"], { strength });
        vi.setSystemTime(at(8));
      },
    });
    await expect.element(page.getByText("25 mg", { exact: true })).toBeVisible();
    for (const strength of strengths) {
      for (const action of ["Skip", "Take"]) {
        const name = `${action} Losartana, ${strength}`;
        expect(page.getByRole("button", { name, exact: true }).elements()).toHaveLength(1);
      }
    }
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
    await expect.element(page.getByRole("heading", { name: "All done for today" })).toBeVisible();
    expect(page.getByText(`Taken at ${clock(8, 5)}`).elements()).toHaveLength(4);
    await expect.poll(() => stockOf(client, "Sinvastatina")).toBe(9);

    await expect.element(page.getByText("4 doses taken")).toBeVisible();
    const answer = client.holdNext("undoDoses");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.element(page.getByRole("button", { name: "Took all" })).toBeVisible();
    await expect.element(page.getByText("All done for today")).not.toBeInTheDocument();
    answer();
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
    await expect.element(page.getByText("50 mg", { exact: true })).toBeVisible();
    await expect
      .element(
        page.getByRole("button", { name: `Open Losartana, 50 mg, Late, due at ${clock(8)}` }),
      )
      .toBeVisible();
    expect(
      page.getByLabelText(`Late, due at ${clock(8)}`, { exact: true }).elements(),
    ).toHaveLength(2);
    await page.getByRole("button", { name: "Take Losartana, 50 mg" }).click();
    await expect
      .element(page.getByText(`Taken late, at ${clock(8, 40)}`, { exact: true }))
      .toBeVisible();
    await expect.element(page.getByText("Losartana, 50 mg taken")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Take Metformina" })).toBeVisible();
    expect(page.getByLabelText(/^Late, due at /).elements()).toHaveLength(1);
    await expect.element(page.getByRole("button", { name: "Took all" })).not.toBeInTheDocument();
    await expect.poll(() => stockOf(client, "Losartana")).toBe(9);
  });

  test("a long medicine name still shows its strength, right after the name", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(
          client,
          "Losartana Potássica com Hidroclorotiazida de liberação prolongada",
          ["08:00"],
          {
            strength: "50 mg + 12,5 mg",
          },
        );
        vi.setSystemTime(at(7));
      },
    });
    const strength = page.getByText("50 mg + 12,5 mg", { exact: true });
    await expect.element(strength).toBeVisible();
    const box = strength.element().getBoundingClientRect();
    expect(box.width).toBeGreaterThan(0);
    expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
  });

  test("ADD-8: an insulin dose reads in units, and taking it uses them from the stock", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Lantus", [], {
          form: "injection",
          unit: "iu",
          stock: 300,
          schedules: [insulin(client, 10)],
        });
        await add(client, "Ozempic", ["08:00"], { form: "injection" });
        vi.setSystemTime(at(8));
      },
    });
    await expect
      .element(page.getByRole("button", { name: `Open Lantus, ${clock(8)}, 10 units` }))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: `Open Ozempic, ${clock(8)}`, exact: true }))
      .toBeVisible();
    await page.getByRole("button", { name: "Inject Lantus" }).click();
    await expect.poll(() => stockOf(client, "Lantus")).toBe(290);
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
    await expect.element(page.getByText(clock(8), { exact: true })).toBeVisible();
    await expect.element(page.getByText(clock(14), { exact: true })).toBeVisible();
    await expect.element(page.getByLabelText(/^Late, due at /)).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("button", { name: "Skip Losartana" }).first())
      .toBeVisible();
    await page.getByRole("button", { name: "Took Losartana" }).click();
    const [missedDose] = (await client.day(today)).missed;
    expect(routerNavigations().at(-1)).toBe(`/doses/${missedDose?.id}/taken`);
  });

  test("MPG-1: a medicine's name on a due, missed, later or when-needed row opens its page in Today, and Skip keeps its own button", async () => {
    const ids: Record<string, string> = {};
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        ids.losartana = (await add(client, "Losartana", ["08:00", "14:00"])).id;
        ids.omeprazol = (await add(client, "Omeprazol", ["20:00"])).id;
        ids.dipirona = (await asNeeded(client, "Dipirona")).id;
        vi.setSystemTime(at(14, 10));
      },
    });
    const open = (name: string) => page.getByRole("button", { name: new RegExp(`^Open ${name}`) });
    await expect.element(page.getByRole("heading", { name: "Missed" })).toBeVisible();
    await open("Losartana").first().click();
    await open("Losartana").last().click();
    await open("Omeprazol").click();
    await open("Dipirona").click();
    const pageOf = (id: string | undefined) => `/(tabs)/(today)/medicines/${id}`;
    expect(routerNavigations()).toEqual([
      pageOf(ids.losartana),
      pageOf(ids.losartana),
      pageOf(ids.omeprazol),
      pageOf(ids.dipirona),
    ]);
    await page.getByRole("button", { name: "Skip Losartana" }).first().click();
    await expect.element(page.getByRole("alertdialog")).toBeVisible();
    expect(routerNavigations()).toHaveLength(4);
  });

  test("in Portuguese, a medicine's name on Today opens its page", async () => {
    let losartanaId = "";
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        losartanaId = (await add(client, "Losartana", ["08:00"])).id;
        vi.setSystemTime(at(8));
      },
    });
    await page.getByRole("button", { name: /^Abrir Losartana/ }).click();
    expect(routerNavigations()).toEqual([`/(tabs)/(today)/medicines/${losartanaId}`]);
  });

  test("a cream reads as used, not taken: Use, the early question, the confirmation and Used it", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Hidratante", ["06:00", "10:00", "14:00"], { form: "cream", unit: "g" });
        vi.setSystemTime(at(10, 15));
      },
    });
    await expect.element(page.getByRole("button", { name: "Used Hidratante" })).toBeVisible();
    await page.getByRole("button", { name: "Use Hidratante" }).last().click();
    const asked = page.getByRole("alertdialog", { name: "Use Hidratante early?" });
    await asked.getByRole("button", { name: "Use now" }).click();
    await expect
      .element(
        page.getByRole("button", { name: `Hidratante, Used early, at ${clock(10, 15)}, 1 g` }),
      )
      .toBeVisible();
    await expect.element(page.getByText("Hidratante used")).toBeVisible();
    expect(page.getByRole("button", { name: /^(Take|Took)\b/ }).elements()).toHaveLength(0);
    expect(page.getByText(/\b(taken|Taken)\b/).elements()).toHaveLength(0);
  });

  test("an injection reads as injected and a spray as used, each on its own row", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Ozempic", ["10:00"], { form: "injection", unit: "count" });
        await add(client, "Nasal", ["10:00"], { form: "spray", unit: "spray" });
        vi.setSystemTime(at(10, 5));
      },
    });
    await page.getByRole("button", { name: "Inject Ozempic" }).click();
    await expect.element(page.getByText("Ozempic injected")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Use Nasal" })).toBeVisible();
    expect(page.getByRole("button", { name: /^(Take|Took)\b/ }).elements()).toHaveLength(0);
  });

  test("TOD-6: taking more than 30 minutes early asks first, and Cancel leaves it pending", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["10:00"]);
        vi.setSystemTime(at(8));
      },
    });
    await page.getByRole("button", { name: "Take Losartana" }).click();
    const asked = page.getByRole("alertdialog", { name: "Take Losartana early?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent(`It's due at ${clock(10)}.`);
    await asked.getByRole("button", { name: "Cancel" }).click();
    await expect.element(asked).not.toBeInTheDocument();
    await expect.element(page.getByText(`Taken early, at ${clock(8)}`)).not.toBeInTheDocument();
    expect((await client.day(today)).left).toBe(1);

    await page.getByRole("button", { name: "Take Losartana" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Take now" }).click();
    await expect.element(page.getByText(`Taken early, at ${clock(8)}`)).toBeVisible();
  });

  test("TOD-7: taking an after-last dose late schedules the next dose from the take without a warning", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Paracetamol", [], {
          schedules: [
            {
              id: client.newId(),
              kind: "after_last",
              startsOn: today,
              everyHours: 8,
              first: { time: "08:00", amount: 1 },
            },
          ],
        });
        vi.setSystemTime(at(15, 30));
      },
    });
    await page.getByRole("button", { name: "Take Paracetamol" }).click();
    expect(page.getByRole("alertdialog").elements()).toHaveLength(0);
    await expect.element(page.getByText("Paracetamol taken")).toBeVisible();
    expect((await client.day(today)).groups.map((group) => group.time)).toEqual(["23:30"]);
  });

  async function showBeforeTimingReview() {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["06:00", "14:00"]);
        await add(client, "Vitamina D", ["13:00"]);
        vi.setSystemTime(at(13));
      },
    });
    const all = page.getByRole("button", { name: "Took all" });
    await expect.element(all).toBeVisible();
    await expect.element(all).toBeEnabled();
    return { all, client };
  }

  test("TOD-2: Took all disappears when Today refreshes at the review boundary", async () => {
    const { all, client } = await showBeforeTimingReview();
    appReturns(at(13, 30));
    await expect.element(all).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Take Vitamina D" })).toBeVisible();
    expect((await client.day(today)).done).toHaveLength(0);
  });

  test("TOD-2: Took all rechecks the time if Today stayed open", async () => {
    const { all, client } = await showBeforeTimingReview();
    const visibleButton = all.element() as HTMLButtonElement;
    vi.setSystemTime(at(13, 30));
    visibleButton.click();
    await expect
      .element(page.getByRole("alertdialog", { name: "Check the timing of each dose separately." }))
      .toBeVisible();
    expect((await client.day(today)).done).toHaveLength(0);
  });

  test("TOD-7: every 8 hours, 7 h 30 min late offers to skip and wait for the next dose", async () => {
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
        await add(client, "Losartana", ["13:30"]);
        vi.setSystemTime(at(13, 30));
      },
    });
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    expect(page.getByRole("button", { name: "Took all" }).elements()).toHaveLength(0);
    await page.getByRole("button", { name: "Take Paracetamol" }).first().click();
    const asked = page.getByRole("alertdialog", { name: "Your Paracetamol dose is overdue" });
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
    ).toEqual(["Take anyway", `Skip and wait for ${clock(14)}`, "Cancel"]);
    await asked.getByRole("button", { name: `Skip and wait for ${clock(14)}` }).click();
    await expect.element(page.getByText("Skipped", { exact: true })).toBeVisible();
    const day = await client.day(today);
    expect(day.done).toMatchObject([{ status: "skipped", dueAt: at(6).toISOString() }]);
    expect(day.groups.map(({ time }) => time)).toEqual(["13:30", "14:00", "22:00"]);
    await expect.poll(() => stockOf(client, "Paracetamol")).toBe(10);
  });

  test.each([
    { repeat: "every week", every: 1, unit: "week" as const },
    { repeat: "every 2 days", every: 2, unit: "day" as const },
  ])(
    "TOD-7: a dose taken $repeat is taken straight away the morning after, with no next dose soon",
    async ({ every, unit }) => {
      const { client } = await show(<TodayRoute />, {
        timeZone: () => timeZone,
        before: async (client) => {
          vi.setSystemTime(new Date(2026, 11, 3, 7));
          await add(client, "Vitamina D", [], {
            schedules: [
              {
                id: client.newId(),
                kind: "times",
                startsOn: "2026-12-03",
                times: [{ time: "08:00", amount: 1 }],
                every,
                unit,
              },
            ],
          });
          vi.setSystemTime(at(6));
        },
      });
      await page.getByRole("button", { name: "Take Vitamina D" }).click();
      await expect.element(page.getByText("Vitamina D taken")).toBeVisible();
      expect(page.getByRole("alertdialog").elements()).toHaveLength(0);
      await expect.poll(() => stockOf(client, "Vitamina D")).toBe(9);
    },
  );

  test("TOD-7: a daily dose taken the morning after offers the dose due at the same time", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        vi.setSystemTime(new Date(2026, 11, 3, 7));
        await add(client, "Losartana", [], {
          schedules: [{ ...daily(client, ["08:00"]), startsOn: "2026-12-03" }],
        });
        vi.setSystemTime(at(6));
      },
    });
    await page.getByRole("button", { name: "Take Losartana" }).first().click();
    await expect
      .element(
        page
          .getByRole("alertdialog", { name: "Your Losartana dose is overdue" })
          .getByRole("paragraph"),
      )
      .toHaveTextContent(
        `The next dose is at ${clock(8)}. Taking this one now puts the two close together.`,
      );
  });

  test("TOD-12: Undo is offered for 10 seconds, and is gone when Today shows again later", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(at(8));
      },
    });
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect.element(page.getByText("Losartana taken")).toBeVisible();
    vi.setSystemTime(new Date(2026, 11, 4, 8, 0, 9));
    appReturns();
    await expect.element(page.getByText("Losartana taken")).toBeVisible();
    vi.setSystemTime(new Date(2026, 11, 4, 8, 0, 12));
    appReturns();
    await expect.element(page.getByText("Losartana taken")).not.toBeInTheDocument();
    await expect.element(page.getByText(`Taken at ${clock(8)}`)).toBeVisible();
  });

  test("TOD-12: Undo goes away by itself 10 seconds after it's offered, while Today stays open", async () => {
    letTimersRun();
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(new Date(2026, 11, 4, 8, 0, 0, 400));
      },
    });
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect.element(page.getByText("Losartana taken")).toBeVisible();
    await vi.advanceTimersByTimeAsync(9_000);
    await expect.element(page.getByText("Losartana taken")).toBeVisible();
    await vi.advanceTimersByTimeAsync(2_000);
    await expect.element(page.getByText("Losartana taken")).not.toBeInTheDocument();
    await expect.element(page.getByText(`Taken at ${clock(8)}`)).toBeVisible();
  });

  test("TOD-12: Undo tapped after the 10 seconds keeps the dose taken", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(at(8));
      },
    });
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect.element(page.getByText("Losartana taken")).toBeVisible();
    await expect.poll(() => stockOf(client, "Losartana")).toBe(9);
    vi.setSystemTime(at(9, 30));
    await page.getByRole("button", { name: "Undo" }).click();
    await expect.element(page.getByText("Losartana taken")).not.toBeInTheDocument();
    await expect.element(page.getByText(`Taken at ${clock(8)}`)).toBeVisible();
    expect(await stockOf(client, "Losartana")).toBe(9);
  });

  test("returning while two doses save keeps the second Take and reports a failed first Take", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        await add(client, "Metformina", ["08:00"]);
        vi.setSystemTime(at(8));
      },
    });
    const gate = Promise.withResolvers<void>();
    vi.spyOn(client, "takeDoses").mockImplementationOnce(async () => {
      await gate.promise;
      throw new CapshugApiError(409, { error: "dose_changed" });
    });
    const release = client.holdNext("takeDoses");
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await page.getByRole("button", { name: "Take Metformina" }).click();
    const second = page.getByRole("button", { name: /Metformina, Taken at/ });
    await expect.element(second).toBeVisible();
    appReturns();
    gate.resolve();
    await expect
      .element(page.getByRole("alertdialog"))
      .toHaveAccessibleName("This dose changed on another device. Check it and try again.");
    await expect.element(second).toBeInTheDocument();
    release();
    await expect.poll(() => stockOf(client, "Metformina")).toBe(9);
    expect(await stockOf(client, "Losartana")).toBe(10);
  });

  test("a refused Take says why and offers no Undo", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(at(8));
        client.failNext("takeDoses", new CapshugApiError(409, { error: "dose_changed" }));
      },
    });
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect
      .element(page.getByRole("alertdialog"))
      .toHaveAccessibleName("This dose changed on another device. Check it and try again.");
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    await expect.element(page.getByText("Losartana taken")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Undo" })).not.toBeInTheDocument();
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

  test("a taken or skipped dose under Done opens Edit dose for that day", async () => {
    let recorded = { taken: "", skipped: "" };
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        recorded = await takeLosartanaAndSkipMetformina(client);
      },
    });
    await expect.element(page.getByRole("heading", { name: "Done" })).toBeVisible();
    forgetRouterNavigations();
    await page
      .getByRole("button", { name: `Losartana, Taken at ${clock(8)}`, exact: true })
      .click();
    await page.getByRole("button", { name: "Metformina, Skipped", exact: true }).click();
    expect(routerNavigations()).toEqual([
      `/history/${today}/doses/${recorded.taken}`,
      `/history/${today}/doses/${recorded.skipped}`,
    ]);
  });

  test("SUB-12: after the subscription ends, a dose under Done opens the paywall", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await takeLosartanaAndSkipMetformina(client);
        client.lapse();
      },
    });
    await expect.element(page.getByRole("heading", { name: "Done" })).toBeVisible();
    forgetRouterNavigations();
    await page
      .getByRole("button", { name: `Losartana, Taken at ${clock(8)}`, exact: true })
      .click();
    await page.getByRole("button", { name: "Metformina, Skipped", exact: true }).click();
    expect(routerNavigations()).toEqual(["/subscribe", "/subscribe"]);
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
    await page.getByRole("button", { name: "Add medicine" }).click();
    expect(routerNavigations().at(-1)).toBe("/medicines/add");
  });

  test.each([
    {
      when: "tomorrow, for a daily medicine set up after its time",
      startsOn: today,
      says: "tomorrow",
    },
    { when: "a weekday later this week", startsOn: "2026-12-08", says: "on Tuesday" },
    { when: "a date more than a week away", startsOn: "2026-12-20", says: "on Dec 20, 2026" },
  ])(
    "TOD-15: with nothing left today, the empty state names the next dose: $when",
    async ({ startsOn, says }) => {
      await show(<TodayRoute />, {
        timeZone: () => timeZone,
        before: async (client) => {
          vi.setSystemTime(at(15, 45));
          await add(client, "Losartana", ["08:00"], {
            schedules: [{ ...daily(client, ["08:00"]), startsOn }],
          });
        },
      });
      await expect.element(page.getByText("Nothing to take today")).toBeVisible();
      await expect.element(page.getByText(`Next dose ${says} at ${clock(8)}`)).toBeVisible();
    },
  );

  test.each([
    { startsOn: "2026-12-05", says: "Próxima dose amanhã às 08:00" },
    { startsOn: "2026-12-06", says: "Próxima dose no domingo às 08:00" },
    { startsOn: "2026-12-08", says: "Próxima dose na terça-feira às 08:00" },
  ])(
    "TOD-15: in Portuguese, beside medicines taken when needed, the next scheduled dose reads $says",
    async ({ startsOn, says }) => {
      setUses24hourClock(true);
      await show(<TodayRoute />, {
        locale: "pt-BR",
        timeZone: () => timeZone,
        before: async (client) => {
          await asNeeded(client, "Dipirona");
          await add(client, "Losartana", ["08:00"], {
            schedules: [{ ...daily(client, ["08:00"]), startsOn }],
          });
        },
      });
      await expect
        .element(page.getByRole("heading", { name: "Nada para tomar hoje" }))
        .toBeVisible();
      await expect.element(page.getByText(says)).toBeVisible();
    },
  );

  test("SCH-11: a day with only as-needed medicines has nothing scheduled, and each one offers Take", async () => {
    let dipironaId = "";
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        dipironaId = (await asNeeded(client, "Dipirona")).id;
        const paused = await asNeeded(client, "Buscopan");
        await client.pauseMedicine(paused.id, { until: null });
      },
    });
    await expect.element(page.getByText("Nothing to take today")).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "When needed" })).toBeVisible();
    await expect.element(page.getByText("Buscopan")).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Take Dipirona" }).click();
    expect(routerNavigations().at(-1)).toBe(`/medicines/${dipironaId}/take`);
  });

  test("SCH-11: a medicine taken when needed shows under Done with how many at the end of its time line, and still offers Take", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["20:00"]);
        const dipirona = await asNeeded(client, "Dipirona");
        vi.setSystemTime(at(10));
        await client.takeAsNeeded(dipirona.id, { id: client.newId(), amount: 2 });
      },
    });
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    const done = page.getByRole("button", { name: `Dipirona, Taken at ${clock(10)}, 2 at once` });
    await expect.element(done).toBeVisible();
    const amount = done.getByText("2 at once", { exact: true }).element();
    const timeLine = done.getByText(`Taken at ${clock(10)}`, { exact: true }).element()
      .parentElement!.parentElement!;
    expect(timeLine.contains(amount)).toBe(true);
    await expect.element(page.getByRole("button", { name: "Take Dipirona" })).toBeVisible();
  });

  test("SUB-12: after the subscription ends, Take on a medicine taken when needed opens the paywall", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await asNeeded(client, "Dipirona");
        client.lapse();
      },
    });
    forgetRouterNavigations();
    await page.getByRole("button", { name: "Take Dipirona" }).click();
    expect(routerNavigations()).toEqual(["/subscribe"]);
  });

  test("TOD-9: Snooze asks how long, and Today says when the reminder comes again", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        await add(client, "Metformina", ["08:00"]);
        vi.setSystemTime(at(8, 10));
      },
    });
    await page.getByRole("button", { name: "Snooze" }).click();
    const asked = page.getByRole("alertdialog", { name: "Snooze for how long?" });
    await expect.element(asked.getByRole("button", { name: "5 minutes" })).toBeVisible();
    await asked.getByRole("button", { name: "15 minutes" }).click();
    await expect.element(page.getByText(`Reminder again at ${clock(8, 25)}`)).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    await expect
      .poll(async () => (await client.day(today)).groups.flatMap(({ doses }) => doses))
      .toMatchObject([
        { snoozedUntil: expect.stringMatching(at(8, 25).toISOString().slice(0, 16)) },
        { snoozedUntil: expect.stringMatching(at(8, 25).toISOString().slice(0, 16)) },
      ]);
  });

  test("TOD-9: Cancel leaves the dose as it was, and a later dose has no Snooze", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00", "20:00"]);
        vi.setSystemTime(at(8, 10));
      },
    });
    await expect.element(page.getByRole("button", { name: "Snooze" })).toBeVisible();
    expect(page.getByRole("button", { name: "Snooze" }).elements()).toHaveLength(1);
    await page.getByRole("button", { name: "Snooze" }).click();
    await page
      .getByRole("alertdialog", { name: "Snooze for how long?" })
      .getByRole("button", { name: "Cancel" })
      .click();
    await expect.element(page.getByText(/Reminder again/)).not.toBeInTheDocument();
    expect((await client.day(today)).groups.flatMap(({ doses }) => doses)).toMatchObject([
      { snoozedUntil: null },
      { snoozedUntil: null },
    ]);
  });

  test("PLT-14: offline, Snooze shows the new time at once and is sent when back online", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(at(8, 10));
      },
    });
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "Snooze" }).click();
    await page
      .getByRole("alertdialog", { name: "Snooze for how long?" })
      .getByRole("button", { name: "5 minutes" })
      .click();
    await expect
      .element(page.getByText(`Reminder again at ${clock(8, 15)}`, { exact: true }))
      .toBeVisible();
    await expect.element(page.getByText("Will sync", { exact: true })).toBeVisible();
    expect((await client.day(today)).groups[0]?.doses[0]?.snoozedUntil).toBeNull();

    vi.setSystemTime(at(8, 12));
    onlineManager.setOnline(true);
    await expect
      .poll(async () => (await client.day(today)).groups[0]?.doses[0]?.snoozedUntil?.slice(0, 16))
      .toBe(at(8, 15).toISOString().slice(0, 16));
    await expect
      .element(page.getByText(`Reminder again at ${clock(8, 15)}`, { exact: true }))
      .toBeVisible();
  });

  test("SUB-12: after the subscription ends, Snooze opens the paywall without changing the dose", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(at(8, 10));
        client.lapse();
      },
    });
    forgetRouterNavigations();
    await page.getByRole("button", { name: "Snooze" }).click();
    expect(routerNavigations()).toEqual(["/subscribe"]);
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    expect((await client.day(today)).groups[0]?.doses[0]?.snoozedUntil).toBeNull();
  });

  test("signing out warns about a pending dose and Cancel keeps it for sync", async () => {
    const { client } = await show(
      <>
        <TodayRoute />
        <AccountRoute />
      </>,
      {
        timeZone: () => timeZone,
        before: async (local) => {
          await add(local, "Losartana", ["08:00"]);
          vi.setSystemTime(at(8, 10));
        },
      },
    );
    const signOut = page.getByRole("button", { name: "Sign out", exact: true });
    const dialog = page.getByRole("alertdialog");
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect.element(page.getByRole("button", { name: /Will sync/ })).toBeVisible();
    await signOut.click();
    await expect
      .element(dialog.getByRole("paragraph"))
      .toHaveTextContent(
        "Dose changes that haven’t synced will be lost. To keep them, cancel and wait for them to sync.",
      );
    await dialog.getByRole("button", { name: "Cancel" }).click();
    onlineManager.setOnline(true);
    await expect.poll(async () => (await client.day(today)).done).toHaveLength(1);
    await expect.element(page.getByRole("button", { name: /Will sync/ })).not.toBeInTheDocument();
    await signOut.click();
    await expect
      .element(dialog.getByRole("paragraph"))
      .toHaveTextContent("Your medicines stay in your account.");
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
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await expect
      .element(page.getByRole("button", { name: `Losartana, Taken at ${clock(8, 10)}, Will sync` }))
      .toBeVisible();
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
    await expect
      .element(page.getByRole("button", { name: `Losartana, Taken at ${clock(8, 10)}` }))
      .toBeVisible();
  });

  test("PLT-14: a dose skipped, snoozed or taken when needed offline says Will sync until the server has it", async () => {
    let dipirona = "";
    const { client } = await show(
      <>
        <TodayRoute />
        <TakeTwoNow medicineId={() => dipirona} />
      </>,
      {
        timeZone: () => timeZone,
        before: async (client) => {
          await add(client, "Losartana", ["08:00"]);
          await add(client, "Metformina", ["08:00"]);
          dipirona = (await asNeeded(client, "Dipirona")).id;
          vi.setSystemTime(at(8, 10));
        },
      },
    );
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "Skip Metformina" }).click();
    await page
      .getByRole("alertdialog", { name: "Skip Metformina?" })
      .getByRole("button", { name: "Skip" })
      .click();
    await expect
      .element(page.getByRole("button", { name: "Metformina, Skipped, Will sync" }))
      .toBeVisible();
    await page.getByRole("button", { name: "Snooze" }).click();
    await page
      .getByRole("alertdialog", { name: "Snooze for how long?" })
      .getByRole("button", { name: "5 minutes" })
      .click();
    await expect
      .element(page.getByText(`Reminder again at ${clock(8, 15)}`, { exact: true }))
      .toBeVisible();
    expect(page.getByText("Will sync", { exact: true }).elements()).toHaveLength(2);
    await page.getByRole("button", { name: "Take 2 now" }).click();
    await expect
      .element(
        page.getByRole("button", {
          name: `Dipirona, Taken at ${clock(8, 10)}, 2 at once, Will sync`,
        }),
      )
      .toBeVisible();

    onlineManager.setOnline(true);
    await expect.poll(async () => (await client.day(today)).done).toHaveLength(2);
    await expect.element(page.getByText(/Will sync/)).not.toBeInTheDocument();
    await expect
      .element(page.getByText(`Reminder again at ${clock(8, 15)}`, { exact: true }))
      .toBeVisible();
    await expect.element(page.getByRole("button", { name: "Metformina, Skipped" })).toBeVisible();
  });

  test("PLT-14: a dose taken online shows no Will sync, even while the one before it is still sending", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        await add(client, "Metformina", ["08:00"]);
        vi.setSystemTime(at(8, 10));
      },
    });
    const release = client.holdNext("takeDoses");
    await page.getByRole("button", { name: "Take Losartana" }).click();
    await page.getByRole("button", { name: "Take Metformina" }).click();
    await expect
      .element(page.getByRole("button", { name: `Metformina, Taken at ${clock(8, 10)}` }))
      .toBeVisible();
    await expect.element(page.getByText(/Will sync/)).not.toBeInTheDocument();
    release();
    await expect.poll(async () => (await client.day(today)).done).toHaveLength(2);
    await expect.element(page.getByText(/Will sync/)).not.toBeInTheDocument();
  });

  test("offline before Today was ever loaded, it says so", async () => {
    onlineManager.setOnline(false);
    vi.setSystemTime(at(8));
    await show(<TodayRoute />);
    await expect
      .element(page.getByText("Today's doses will appear when you're back online."))
      .toBeVisible();
    await expect.element(page.getByText("Friday, December 4")).toBeVisible();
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
    await expect.element(page.getByText("Today's doses didn't load.")).toBeVisible();
    await expect.element(page.getByText("Friday, December 4")).toBeVisible();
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
  });

  test("in Portuguese, the day reads in plain words, on a 24-hour phone", async () => {
    setUses24hourClock(true);
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00", "20:00"]);
        await add(client, "Metformina", ["08:00", "20:00"]);
        vi.setSystemTime(at(8));
      },
    });
    await expect.element(page.getByRole("heading", { name: "Na hora de tomar" })).toBeVisible();
    expect(page.getByText("08:00", { exact: true }).elements()).toHaveLength(2);
    await expect.element(page.getByRole("button", { name: "20:00, 2 remédios" })).toBeVisible();
    await page.getByRole("button", { name: "Pular Losartana" }).first().click();
    const asked = page.getByRole("alertdialog", { name: "Pular Losartana?" });
    await expect
      .element(asked.getByRole("paragraph"))
      .toHaveTextContent("A dose não conta como tomada, e o estoque não muda.");
    await asked.getByRole("button", { name: "Pular" }).click();
    await expect.element(page.getByText("Pulei Losartana")).toBeVisible();
    await page.getByRole("button", { name: "Tomar Metformina" }).first().click();
    await expect.element(page.getByText("Tomada às 08:00")).toBeVisible();
    await expect.element(page.getByText("Tomei Metformina")).toBeVisible();
    await expect
      .element(page.getByRole("heading", { name: "Na hora de tomar" }))
      .not.toBeInTheDocument();
  });

  test("ADD-8: in Portuguese, an insulin dose reads in UI", async () => {
    setUses24hourClock(true);
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Lantus", [], {
          form: "injection",
          unit: "iu",
          schedules: [insulin(client, 1)],
        });
        vi.setSystemTime(at(8));
      },
    });
    await expect
      .element(page.getByRole("button", { name: "Abrir Lantus, 08:00, 1 UI" }))
      .toBeVisible();
  });

  test("TOD-15: after adding a medicine, Today shows its doses", async () => {
    vi.setSystemTime(at(6));
    await show(
      <>
        <TodayRoute />
        <AddLosartana />
      </>,
      { timeZone: () => timeZone },
    );
    await expect.element(page.getByText("No medicines yet")).toBeVisible();
    await page.getByRole("button", { name: "Add Losartana" }).click();
    await expect
      .element(page.getByRole("button", { name: `${clock(8)}, 1 medicine` }))
      .toBeVisible();
    await expect.element(page.getByText("No medicines yet")).not.toBeInTheDocument();
  });

  test("a dose comes due, then late, while Today stays open", async () => {
    letTimersRun();
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(new Date(2026, 11, 4, 7, 59, 58));
      },
    });
    await expect
      .element(page.getByRole("button", { name: `${clock(8)}, 1 medicine` }))
      .toBeVisible();
    await vi.advanceTimersByTimeAsync(4_000);
    await expect.element(page.getByRole("heading", { name: "Due now" })).toBeVisible();
    await expect.element(page.getByText(clock(8), { exact: true })).toBeVisible();
    await expect.element(page.getByLabelText(/^Late, due at /)).not.toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(30 * 60_000);
    await expect
      .element(page.getByLabelText(`Late, due at ${clock(8)}`, { exact: true }))
      .toBeVisible();
    await expect.element(page.getByText(clock(8), { exact: true })).toBeVisible();
  });

  test("offline, a dose comes due while Today stays open", async () => {
    letTimersRun();
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(new Date(2026, 11, 4, 7, 59, 58));
      },
    });
    await expect
      .element(page.getByRole("button", { name: `${clock(8)}, 1 medicine` }))
      .toBeVisible();
    onlineManager.setOnline(false);
    await vi.advanceTimersByTimeAsync(4_000);
    await expect.element(page.getByRole("heading", { name: "Due now" })).toBeVisible();
    await expect.element(page.getByText(clock(8), { exact: true })).toBeVisible();
  });

  test("at midnight, Today moves to the new day while it stays open", async () => {
    letTimersRun();
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"], {
          schedules: [{ ...daily(client, ["08:00"]), startsOn: "2026-12-05" }],
        });
        vi.setSystemTime(new Date(2026, 11, 4, 23, 59, 58));
      },
    });
    await expect.element(page.getByText("Nothing to take today")).toBeVisible();
    await expect.element(page.getByText("Friday, December 4")).toBeVisible();
    await vi.advanceTimersByTimeAsync(4_000);
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    await expect.element(page.getByText("Nothing to take today")).not.toBeInTheDocument();
    await expect.element(page.getByText("Saturday, December 5")).toBeVisible();
  });

  test("in Portuguese, missed, early and very late doses ask in plain words, on a 24-hour phone", async () => {
    setUses24hourClock(true);
    const { client } = await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["06:00", "08:00"]);
        await add(client, "Atenolol", ["16:00"]);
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
              first: { time: "00:45", amount: 1 },
            },
          ],
        });
        vi.setSystemTime(at(8, 15));
      },
    });
    await expect.element(page.getByRole("heading", { name: "Não tomadas" })).toBeVisible();
    await expect.element(page.getByText("06:00", { exact: true })).toBeVisible();
    await expect.element(page.getByLabelText(/^Atrasada, era às \d\d:\d\d/)).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Tomei Losartana" })).toBeVisible();

    await page.getByRole("button", { name: "Tomar Paracetamol" }).first().click();
    const veryLate = page.getByRole("alertdialog", {
      name: "A dose de Paracetamol está muito atrasada",
    });
    await expect
      .element(veryLate.getByRole("paragraph"))
      .toHaveTextContent(
        "A próxima dose é às 08:45. Tomar esta agora deixa as duas muito próximas.",
      );
    expect(
      veryLate
        .getByRole("button")
        .elements()
        .map((button) => button.textContent),
    ).toEqual(["Tomar mesmo assim", "Pular e esperar até as 08:45", "Cancelar"]);
    await veryLate.getByRole("button", { name: "Pular e esperar até as 08:45" }).click();
    await expect.element(page.getByText("Pulada", { exact: true })).toBeVisible();
    const day = await client.day(today);
    expect(day.done).toMatchObject([{ status: "skipped", dueAt: at(0, 45).toISOString() }]);
    expect(day.groups.map(({ time }) => time)).toContain("08:45");

    await page.getByRole("button", { name: "Tomar Atenolol" }).click();
    const early = page.getByRole("alertdialog", { name: "Tomar Atenolol antes da hora?" });
    await expect.element(early.getByRole("paragraph")).toHaveTextContent("O horário é às 16:00.");
    await early.getByRole("button", { name: "Tomar agora" }).click();
    await expect.element(page.getByText("Tomada antes da hora, às 08:15")).toBeVisible();
    expect((await client.day(today)).done).toMatchObject([
      { status: "skipped" },
      { status: "taken", timing: "early" },
    ]);
  });

  test("in Portuguese, a day with only a cream used when needed says nothing to use", async () => {
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await client.createMedicine({
          id: client.newId(),
          name: "Hidratante",
          form: "cream",
          unit: "g",
          stock: 50,
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: today }],
        });
      },
    });
    await expect.element(page.getByText("Nada para usar hoje")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Usar Hidratante" })).toBeVisible();
  });

  test("in Portuguese, a cream reads as usada, not tomada, on a 24-hour phone", async () => {
    setUses24hourClock(true);
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Hidratante", ["06:00", "10:00", "14:00"], { form: "cream", unit: "g" });
        vi.setSystemTime(at(10, 15));
      },
    });
    await expect.element(page.getByRole("heading", { name: "Na hora de usar" })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Não usadas" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Usei Hidratante" })).toBeVisible();
    await page.getByRole("button", { name: "Usar Hidratante" }).last().click();
    const asked = page.getByRole("alertdialog", { name: "Usar Hidratante antes da hora?" });
    await asked.getByRole("button", { name: "Usar agora" }).click();
    await expect
      .element(page.getByRole("button", { name: "Hidratante, Usada antes da hora, às 10:15, 1 g" }))
      .toBeVisible();
    await expect.element(page.getByText("Usei Hidratante")).toBeVisible();
    expect(page.getByText(/tom(ar|ei|ad[ao])/i).elements()).toHaveLength(0);
  });

  test("in Portuguese, a patch reads as aplicada, not tomada", async () => {
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Adesivo", ["10:00"], { form: "patch", unit: "count" });
        vi.setSystemTime(at(10, 5));
      },
    });
    await expect.element(page.getByRole("heading", { name: "Na hora de aplicar" })).toBeVisible();
    await page.getByRole("button", { name: "Aplicar Adesivo" }).click();
    await expect.element(page.getByText("Apliquei Adesivo")).toBeVisible();
    expect(page.getByText(/tom(ar|ei|ad[ao])/i).elements()).toHaveLength(0);
  });

  test("in Portuguese, Took all, all done and Undo offline read in plain words", async () => {
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        await add(client, "Metformina", ["08:00"]);
        vi.setSystemTime(at(8));
      },
    });
    await expect.element(page.getByText("sexta-feira, 4 de dezembro")).toBeVisible();
    await page.getByRole("button", { name: "Tomei todos" }).click();
    await expect.element(page.getByText("2 doses tomadas")).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Tudo certo por hoje" })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Concluídas" })).toBeVisible();
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "Desfazer" }).click();
    await expect
      .element(page.getByRole("alertdialog"))
      .toHaveAccessibleName(
        "Essa mudança precisa de conexão. Tente de novo quando estiver online.",
      );
  });

  test("in Portuguese, Snooze, Will sync and the medicines taken when needed read in plain words, on a 24-hour phone", async () => {
    setUses24hourClock(true);
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        await asNeeded(client, "Dipirona");
        vi.setSystemTime(at(8, 10));
      },
    });
    await expect.element(page.getByRole("heading", { name: "Quando precisar" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Tomar Dipirona" })).toBeVisible();
    await page.getByRole("button", { name: "Adiar" }).click();
    const asked = page.getByRole("alertdialog", { name: "Adiar por quanto tempo?" });
    await expect.element(asked.getByRole("button", { name: "5 minutos" })).toBeVisible();
    await asked.getByRole("button", { name: "15 minutos" }).click();
    await expect.element(page.getByText("Novo lembrete às 08:25")).toBeVisible();
    onlineManager.setOnline(false);
    await page.getByRole("button", { name: "Tomar Losartana" }).click();
    await expect
      .element(page.getByRole("button", { name: "Losartana, Tomada às 08:10, Vai sincronizar" }))
      .toBeVisible();
  });

  test("in Portuguese, an empty day and a failed load say so", async () => {
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        await client.createMedicine({
          id: client.newId(),
          name: "Dipirona",
          form: "pill",
          schedules: [{ id: client.newId(), kind: "as_needed", startsOn: today }],
        });
        client.failNext("day", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("As doses de hoje não carregaram.")).toBeVisible();
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect.element(page.getByText("Nada para tomar hoje")).toBeVisible();
  });

  test("in Portuguese, a taken or skipped dose under Concluídas opens Edit dose for that day", async () => {
    setUses24hourClock(true);
    let recorded = { taken: "", skipped: "" };
    await show(<TodayRoute />, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        recorded = await takeLosartanaAndSkipMetformina(client);
      },
    });
    await expect.element(page.getByRole("heading", { name: "Concluídas" })).toBeVisible();
    forgetRouterNavigations();
    await page.getByRole("button", { name: "Losartana, Tomada às 08:00", exact: true }).click();
    await page.getByRole("button", { name: "Metformina, Pulada", exact: true }).click();
    expect(routerNavigations()).toEqual([
      `/history/${today}/doses/${recorded.taken}`,
      `/history/${today}/doses/${recorded.skipped}`,
    ]);
  });

  test("in Portuguese, a new account offers Add medicine", async () => {
    await show(<TodayRoute />, { locale: "pt-BR" });
    await expect.element(page.getByText("Nenhum remédio ainda")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Adicionar remédio" })).toBeVisible();
  });
});
