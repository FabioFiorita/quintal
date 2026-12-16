import { takeAsNeededMutationOptions } from "../doses/take-as-needed.ts";
import { undoDosesMutationOptions } from "../doses/undo-doses.ts";
import type { Medicines, ReminderPreferences, Today } from "@capshug/contracts";
import { QueryClient, QueryObserver, type MutationOptions } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import { CapshugApiError } from "../../errors.ts";
import { dayQueryOptions } from "../doses/day.ts";
import { takeDosesMutationOptions } from "../doses/take-doses.ts";
import { reminderPreferencesQueryOptions } from "../reminders/reminder-preferences.ts";
import { updateReminderPreferencesMutationOptions } from "../reminders/update-reminder-preferences.ts";
import { createLocalCapshugClient, type LocalCapshugClient } from "./adapters/local.ts";
import { daily, saoPaulo } from "./adapters/testing.ts";
import { archiveMedicineMutationOptions } from "./archive-medicine.ts";
import { createMedicineMutationOptions } from "./create-medicine.ts";
import { deleteMedicineMutationOptions } from "./delete-medicine.ts";
import { medicinesQueryOptions } from "./medicines.ts";
import { pauseMedicineMutationOptions, resumeMedicineMutationOptions } from "./pause-medicine.ts";
import { recordStockMutationOptions } from "./record-stock.ts";

const today = "2026-12-04";
const cleanups: (() => void)[] = [];

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

async function openToday(stock = 30) {
  const client = createLocalCapshugClient({
    newId: () => crypto.randomUUID(),
    now: () => "2026-12-04T10:00:00.000Z",
    timeZone: () => saoPaulo,
  });
  const losartana = await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock,
    schedules: [daily(client.newId(), ["08:00", "20:00"])],
  });
  const vitamin = await client.createMedicine({
    id: client.newId(),
    name: "Vitamina D",
    form: "pill",
    stock: 10,
    schedules: [daily(client.newId(), ["09:00"])],
  });
  const queryClient = new QueryClient();
  cleanups.push(
    new QueryObserver(queryClient, medicinesQueryOptions(client)).subscribe(() => undefined),
    new QueryObserver(queryClient, dayQueryOptions(client, today)).subscribe(() => undefined),
    new QueryObserver(queryClient, reminderPreferencesQueryOptions(client)).subscribe(
      () => undefined,
    ),
    () => queryClient.clear(),
  );
  await vi.waitFor(() => {
    expect(queryClient.getQueryData(medicinesQueryOptions(client).queryKey)).toBeDefined();
    expect(queryClient.getQueryData(dayQueryOptions(client, today).queryKey)).toBeDefined();
    expect(
      queryClient.getQueryData(reminderPreferencesQueryOptions(client).queryKey),
    ).toBeDefined();
  });
  await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
  const loads = {
    medicines: vi.spyOn(client, "listMedicines"),
    day: vi.spyOn(client, "day"),
    preferences: vi.spyOn(client, "reminderPreferences"),
  };
  return {
    client,
    queryClient,
    losartana,
    vitamin,
    loads,
    medicines: () => queryClient.getQueryData<Medicines>(medicinesQueryOptions(client).queryKey)!,
    day: () => queryClient.getQueryData<Today>(dayQueryOptions(client, today).queryKey)!,
    preferences: () =>
      queryClient.getQueryData<ReminderPreferences>(
        reminderPreferencesQueryOptions(client).queryKey,
      )!,
  };
}

function send<Data, Variables, Context>(
  queryClient: QueryClient,
  options: MutationOptions<Data, Error, Variables, Context>,
  variables: Variables,
) {
  return queryClient.getMutationCache().build(queryClient, options).execute(variables);
}

const named = (medicines: Medicines) => medicines.map(({ name, status }) => `${name} ${status}`);

async function settled(queryClient: QueryClient) {
  await vi.waitFor(() => {
    expect(queryClient.isMutating()).toBe(0);
    expect(queryClient.isFetching()).toBe(0);
  });
}

async function serverCopy(client: LocalCapshugClient) {
  const [medicines, day] = await Promise.all([client.listMedicines(), client.day(today)]);
  return { medicines, day };
}

test("a taken dose shows as done at once, and the medicines take the server's stock without loading again", async () => {
  const { client, queryClient, losartana, loads, medicines, day } = await openToday();
  const [morning] = day().groups.flatMap(({ doses }) => doses);
  const answer = client.holdNext("takeDoses");
  const taking = send(queryClient, takeDosesMutationOptions(client), {
    doses: [{ id: morning!.id, version: morning!.version }],
    takenAt: "2026-12-04T10:00:00.000Z",
  });

  await vi.waitFor(() => expect(day().done).toMatchObject([{ id: morning!.id, status: "taken" }]));
  expect(queryClient.isMutating()).toBe(1);
  expect(medicines().find(({ id }) => id === losartana.id)?.stock).toBe(29);

  answer();
  await taking;
  expect(medicines().find(({ id }) => id === losartana.id)?.stock).toBe(29);
  await settled(queryClient);
  expect(loads.medicines).not.toHaveBeenCalled();
  expect(loads.day).toHaveBeenCalledOnce();
  expect({ medicines: medicines(), day: day() }).toEqual(await serverCopy(client));
});

test("a take refused for a lapsed subscription or a conflict puts Today and the medicines back", async () => {
  const { client, queryClient, medicines, day } = await openToday();
  const before = { medicines: medicines(), day: day() };
  const [morning] = before.day.groups.flatMap(({ doses }) => doses);
  const take = () =>
    send(queryClient, takeDosesMutationOptions(client), {
      doses: [{ id: morning!.id, version: morning!.version }],
      takenAt: "2026-12-04T10:00:00.000Z",
    });

  client.lapse();
  const answer = client.holdNext("takeDoses");
  const refused = take();
  await vi.waitFor(() => expect(day().done).toHaveLength(1));
  answer();
  await expect(refused).rejects.toMatchObject({ status: 402 });
  await settled(queryClient);
  expect({ medicines: medicines(), day: day() }).toEqual({
    ...before,
    day: {
      ...before.day,
      remindersStopOn: "2027-01-03",
      remindersStopAt: expect.any(String),
      remindersStopReason: "plan_ended",
    },
  });

  client.subscribe();
  const conflict = new CapshugApiError(409, { error: "dose_changed" });
  client.failNext("takeDoses", conflict);
  await expect(take()).rejects.toBe(conflict);
  await settled(queryClient);
  expect({ medicines: medicines(), day: day() }).toEqual(before);
});

test("pausing and archiving move the medicine at once and keep the server's answer without loading again", async () => {
  const { client, queryClient, losartana, vitamin, loads, medicines } = await openToday();
  expect(named(medicines())).toEqual(["Losartana active", "Vitamina D active"]);

  const answer = client.holdNext("pauseMedicine");
  const pausing = send(queryClient, pauseMedicineMutationOptions(client), {
    medicineId: losartana.id,
    until: null,
  });
  await vi.waitFor(() =>
    expect(named(medicines())).toEqual(["Vitamina D active", "Losartana paused"]),
  );
  answer();
  await pausing;

  await send(queryClient, archiveMedicineMutationOptions(client), vitamin.id);
  expect(named(medicines())).toEqual(["Losartana paused", "Vitamina D archived"]);
  await settled(queryClient);
  expect(loads.medicines).not.toHaveBeenCalled();
  expect(medicines()).toEqual(await client.listMedicines());
});

test("a resume stays on screen while the earlier pause's answer arrives", async () => {
  const { client, queryClient, losartana, loads, medicines } = await openToday();
  const status = () => medicines().find(({ id }) => id === losartana.id)?.status;
  const pauseAnswer = client.holdNext("pauseMedicine");
  const pausing = send(queryClient, pauseMedicineMutationOptions(client), {
    medicineId: losartana.id,
    until: null,
  });
  await vi.waitFor(() => expect(status()).toBe("paused"));
  const resumeAnswer = client.holdNext("resumeMedicine");
  const resuming = send(queryClient, resumeMedicineMutationOptions(client), losartana.id);
  await vi.waitFor(() => expect(status()).toBe("active"));

  pauseAnswer();
  await pausing;
  expect(status()).toBe("active");

  resumeAnswer();
  await resuming;
  await settled(queryClient);
  expect(loads.medicines).toHaveBeenCalledOnce();
  expect(medicines()).toEqual(await client.listMedicines());
});

test("a medicine change refused for a lapsed subscription or a failure puts the medicines back", async () => {
  const { client, queryClient, vitamin, losartana, medicines } = await openToday();
  const before = medicines();

  client.lapse();
  const answer = client.holdNext("archiveMedicine");
  const refused = send(queryClient, archiveMedicineMutationOptions(client), vitamin.id);
  await vi.waitFor(() => expect(named(medicines())).toContain("Vitamina D archived"));
  answer();
  await expect(refused).rejects.toEqual(
    new CapshugApiError(402, { error: "subscription_required" }),
  );
  await settled(queryClient);
  expect(medicines()).toEqual(before);

  client.subscribe();
  client.failNext("pauseMedicine", new Error("The connection dropped."));
  await expect(
    send(queryClient, pauseMedicineMutationOptions(client), {
      medicineId: losartana.id,
      until: null,
    }),
  ).rejects.toThrow("The connection dropped.");
  await settled(queryClient);
  expect(medicines()).toEqual(before);
});

test("a new, refilled or deleted medicine changes the medicines in list order without loading them again", async () => {
  const { client, queryClient, vitamin, loads, medicines } = await openToday();

  const made = await send(queryClient, createMedicineMutationOptions(client), {
    id: client.newId(),
    name: "Amoxicilina",
    form: "pill",
    stock: 21,
    schedules: [daily(client.newId(), ["07:30"])],
  });
  expect(named(medicines())).toEqual([
    "Amoxicilina active",
    "Losartana active",
    "Vitamina D active",
  ]);

  await send(queryClient, recordStockMutationOptions(client), {
    medicineId: vitamin.id,
    movement: { id: client.newId(), kind: "refill", quantity: 30 },
  });
  expect(medicines().find(({ id }) => id === vitamin.id)?.stock).toBe(40);

  await send(queryClient, deleteMedicineMutationOptions(client), made.id);
  expect(named(medicines())).toEqual(["Losartana active", "Vitamina D active"]);

  await settled(queryClient);
  expect(loads.medicines).not.toHaveBeenCalled();
  expect(medicines()).toEqual(await client.listMedicines());
});

test("the low-stock switch shows at once, keeps the server's answer without loading again, and goes back on a failure", async () => {
  const { client, queryClient, loads, preferences } = await openToday();
  expect(preferences()).toEqual({ lowStockAlerts: true, progressNotifications: true });

  const answer = client.holdNext("updateReminderPreferences");
  const turningOff = send(queryClient, updateReminderPreferencesMutationOptions(client), {
    lowStockAlerts: false,
  });
  await vi.waitFor(() =>
    expect(preferences()).toEqual({ lowStockAlerts: false, progressNotifications: true }),
  );
  answer();
  await turningOff;
  await settled(queryClient);
  expect(loads.preferences).not.toHaveBeenCalled();
  expect(preferences()).toEqual(await client.reminderPreferences());

  client.failNext("updateReminderPreferences", new Error("The connection dropped."));
  await expect(
    send(queryClient, updateReminderPreferencesMutationOptions(client), { lowStockAlerts: true }),
  ).rejects.toThrow("The connection dropped.");
  expect(preferences()).toEqual({ lowStockAlerts: false, progressNotifications: true });
});

test("undo reopens a group and restores stock before the reply, then rolls both back on refusal", async () => {
  const { client, queryClient, medicines, day } = await openToday();
  const dose = day().groups[0]!.doses[0]!;
  await send(queryClient, takeDosesMutationOptions(client), {
    doses: [{ id: dose.id, version: dose.version }],
    takenAt: "2026-12-04T10:00:00.000Z",
  });
  const before = { medicines: medicines(), day: day() };
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-04T10:00:00.000Z") });
  cleanups.push(() => vi.useRealTimers());
  const answer = client.holdNext("undoDoses");
  const undo = send(queryClient, undoDosesMutationOptions(client), {
    doses: [{ id: dose.id, version: dose.version }],
  });
  await vi.waitFor(() => expect(day().done).toEqual([]));
  expect(day().groups[0]?.doses).toMatchObject([{ id: dose.id, takenAt: null, timing: null }]);
  expect(day().left).toBe(3);
  expect(medicines().find(({ id }) => id === dose.medicineId)?.stock).toBe(30);
  answer();
  await expect(undo).rejects.toMatchObject({ status: 409 });
  expect({ medicines: medicines(), day: day() }).toEqual(before);
});

test("as-needed take and undo change the count and Done together before each reply", async () => {
  const { client, queryClient, medicines, day } = await openToday();
  const medicine = await send(queryClient, createMedicineMutationOptions(client), {
    id: client.newId(),
    name: "Dipirona",
    form: "pill",
    stock: 3.3,
    schedules: [{ id: client.newId(), kind: "as_needed", startsOn: today }],
  });
  const stock = () => medicines().find(({ id }) => id === medicine.id)?.stock;
  const dose = { id: client.newId(), amount: 1.1, takenAt: "2026-12-04T10:00:00.000Z" };
  const answer = client.holdNext("takeAsNeeded");
  const take = send(queryClient, takeAsNeededMutationOptions(client), {
    medicineId: medicine.id,
    dose,
  });
  await vi.waitFor(() => expect(day().done).toMatchObject([{ id: dose.id }]));
  expect(stock()).toBe(2.2);
  answer();
  await take;
  const release = client.holdNext("undoDoses");
  const undo = send(queryClient, undoDosesMutationOptions(client), {
    doses: [{ id: dose.id, version: 1 }],
  });
  await vi.waitFor(() => expect(day().done).toEqual([]));
  expect(stock()).toBe(3.3);
  expect(day().left).toBe(3);
  release();
  await undo;
  expect({ medicines: medicines(), day: day() }).toEqual(await serverCopy(client));
});

test.each([
  [{ kind: "refill", quantity: 2.5 }, 12.5],
  [{ kind: "adjust", count: 4 }, 4],
] as const)(
  "stock changes immediately for %o and rolls back when refused",
  async (movement, stock) => {
    const { client, queryClient, vitamin, medicines } = await openToday();
    const before = medicines();
    const answer = client.holdNext("recordStock");
    client.lapse();
    const saving = send(queryClient, recordStockMutationOptions(client), {
      medicineId: vitamin.id,
      movement: { id: client.newId(), ...movement },
    });
    await vi.waitFor(() =>
      expect(medicines().find(({ id }) => id === vitamin.id)?.stock).toBe(stock),
    );
    answer();
    await expect(saving).rejects.toMatchObject({ status: 402 });
    expect(medicines()).toEqual(before);
  },
);

test.each([0, 0.5])("Undo restores only the available %s pills before the reply", async (stock) => {
  const { client, queryClient, day, medicines, losartana } = await openToday(stock);
  const dose = day().groups[0]!.doses[0]!;
  await send(queryClient, takeDosesMutationOptions(client), {
    doses: [{ id: dose.id, version: dose.version }],
    takenAt: "2026-12-04T10:00:00.000Z",
  });
  const count = () => medicines().find((m) => m.id === losartana.id)?.stock;
  expect(count()).toBe(0);
  const release = client.holdNext("undoDoses");
  const undo = send(queryClient, undoDosesMutationOptions(client), {
    doses: [{ id: dose.id, version: dose.version + 1 }],
  });
  await vi.waitFor(() => expect(day().done).toEqual([]));
  const optimistic = count();
  release();
  await undo;
  expect(optimistic).toBe(stock);
  expect(count()).toBe(stock);
});

test("a quick Resume reaches storage after the held Pause", async () => {
  const { client, queryClient, losartana, medicines } = await openToday();
  const status = () => medicines().find((m) => m.id === losartana.id)?.status;
  const release = client.holdNext("pauseMedicine");
  const first = send(queryClient, pauseMedicineMutationOptions(client), {
    medicineId: losartana.id,
    until: null,
  });
  await vi.waitFor(() => expect(status()).toBe("paused"));
  const second = send(queryClient, resumeMedicineMutationOptions(client), losartana.id);
  await vi.waitFor(() => expect(status()).toBe("active"));
  release();
  await Promise.all([first, second]);
  expect((await client.listMedicines()).find((m) => m.id === losartana.id)?.status).toBe("active");
  expect(medicines()).toEqual(await client.listMedicines());
});

test("a quick correction counts stock after a held Take", async () => {
  const { client, queryClient, day, medicines, losartana } = await openToday();
  const dose = day().groups[0]!.doses[0]!;
  const release = client.holdNext("takeDoses");
  const first = send(queryClient, takeDosesMutationOptions(client), {
    doses: [{ id: dose.id, version: dose.version }],
    takenAt: "2026-12-04T10:00:00.000Z",
  });
  const stock = () => medicines().find((m) => m.id === losartana.id)?.stock;
  await vi.waitFor(() => expect(stock()).toBe(29));
  const second = send(queryClient, recordStockMutationOptions(client), {
    medicineId: losartana.id,
    movement: { id: client.newId(), kind: "adjust", count: 8 },
  });
  await vi.waitFor(() => expect(stock()).toBe(8));
  release();
  await Promise.all([first, second]);
  expect((await client.listMedicines()).find((m) => m.id === losartana.id)?.stock).toBe(8);
  expect(medicines()).toEqual(await client.listMedicines());
});
