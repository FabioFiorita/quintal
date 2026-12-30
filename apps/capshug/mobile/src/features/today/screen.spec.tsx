import AccountRoute from "../../app/account/index.tsx";
import { forgetRouterNavigations, routerNavigations } from "@quintal/mobile-testing/expo-router";
import { useCapshugClient, useCreateMedicine, useTakeAsNeeded } from "@capshug/client";
import type { CapshugSandbox } from "@capshug/client/sandbox";
import type { CreateMedicine, ScheduleInput } from "@capshug/contracts";
import { focusManager, onlineManager } from "@tanstack/react-query";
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

function daily(client: CapshugSandbox, times: string[]): ScheduleInput {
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
  client: CapshugSandbox,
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

function asNeeded(client: CapshugSandbox, name: string) {
  return client.createMedicine({
    id: client.newId(),
    name,
    form: "pill",
    stock: 10,
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: today }],
  });
}

function savedTimeZone(client: CapshugSandbox) {
  const saved = Promise.withResolvers<string>();
  const follow = client.followTimeZone.bind(client);
  client.followTimeZone = async (input) => {
    const answer = await follow(input);
    saved.resolve(answer.timeZone);
    return answer;
  };
  return saved.promise;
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

async function stockOf(client: CapshugSandbox, name: string) {
  return (await client.listMedicines()).find((medicine) => medicine.name === name)?.stock;
}

async function takeLosartanaAndSkipMetformina(client: CapshugSandbox) {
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

  test("SCH-15: when Today opens after the phone's zone changed, it tells the server and a 20:00 dose comes due at 20:00 on the phone's clock", async () => {
    const phone = { timeZone: away };
    let saved: Promise<string> | undefined;
    await show(<TodayRoute />, {
      timeZone: () => phone.timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["20:00"]);
        vi.setSystemTime(at(7));
        phone.timeZone = timeZone;
        saved = savedTimeZone(client);
      },
    });
    expect(await saved).toBe(timeZone);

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

    const saved = savedTimeZone(client);
    phone.timeZone = timeZone;
    appReturns(at(7, 1));
    expect(await saved).toBe(timeZone);
    appReturns(at(20, 1));

    await expect.element(dueNow()).toBeVisible();
    await expect.element(page.getByText("Losartana").first()).toBeVisible();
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

  test("TOD-3: Took it on a missed dose asks when it was taken", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00", "14:00"]);
        vi.setSystemTime(at(14, 10));
      },
    });
    await page.getByRole("button", { name: "Took Losartana" }).click();
    const [missed] = (await client.day(today)).missed;
    expect(routerNavigations().at(-1)).toBe(`/doses/${missed?.id}/taken`);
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
    const undo = page.getByRole("button", { name: "Undo" }).element() as HTMLElement;
    vi.setSystemTime(at(9, 30));
    undo.click();
    await expect.element(page.getByText("Losartana taken")).not.toBeInTheDocument();
    await expect.element(page.getByText(`Taken at ${clock(8)}`)).toBeVisible();
    expect(await stockOf(client, "Losartana")).toBe(9);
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

  test("SUB-12: after the subscription ends, a dose under Done opens the paywall", async () => {
    await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await takeLosartanaAndSkipMetformina(client);
        await client.lapse();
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

  test("SUB-12: after the subscription ends, Snooze opens the paywall without changing the dose", async () => {
    const { client } = await show(<TodayRoute />, {
      timeZone: () => timeZone,
      before: async (client) => {
        await add(client, "Losartana", ["08:00"]);
        vi.setSystemTime(at(8, 10));
        await client.lapse();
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
        "Dose changes that haven't synced will be lost. To keep them, cancel and wait for them to sync.",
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
        vi.setSystemTime(at(7, 50));
      },
    });
    await expect
      .element(page.getByRole("button", { name: `${clock(8)}, 1 medicine` }))
      .toBeVisible();
    await vi.advanceTimersByTimeAsync(11 * 60_000);
    await expect.element(page.getByRole("heading", { name: "Due now" })).toBeVisible();
    await expect.element(page.getByText(clock(8), { exact: true })).toBeVisible();
    await expect.element(page.getByLabelText(/^Late, due at /)).not.toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(30 * 60_000);
    await expect
      .element(page.getByLabelText(`Late, due at ${clock(8)}`, { exact: true }))
      .toBeVisible();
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
        vi.setSystemTime(at(23, 50));
      },
    });
    await expect.element(page.getByText("Nothing to take today")).toBeVisible();
    await expect.element(page.getByText("Friday, December 4")).toBeVisible();
    await vi.advanceTimersByTimeAsync(11 * 60_000);
    await expect.element(page.getByRole("button", { name: "Take Losartana" })).toBeVisible();
    await expect.element(page.getByText("Nothing to take today")).not.toBeInTheDocument();
    await expect.element(page.getByText("Saturday, December 5")).toBeVisible();
  });
});
