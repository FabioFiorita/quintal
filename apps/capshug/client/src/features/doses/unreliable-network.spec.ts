import { createTestApp } from "@capshug/server/testing";
import type { Dose, DoseChanges, Medicine, Today } from "@capshug/contracts";
import { unreliableNetwork, type Connection, type Trip } from "@quintal/api/client/testing";
import { memorySessionStore } from "@quintal/auth/client";
import {
  focusManager,
  QueryObserver,
  type MutationOptions,
  type QueryClient,
} from "@tanstack/react-query";
import * as fc from "fast-check";
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { sessionQueryOptions } from "../account/session.ts";
import { createCapshugClient } from "../medicines/adapters/http.ts";
import { asNeeded, daily } from "../medicines/adapters/testing.ts";
import { medicinesQueryOptions } from "../medicines/medicines.ts";
import { keepOffline } from "../offline/persist.ts";
import { createCapshugQueryClient } from "../offline/query-client.ts";
import { memoryOfflineStorage } from "../offline/testing.ts";
import { dayQueryOptions } from "./day.ts";
import { skipDosesMutationOptions } from "./skip-doses.ts";
import { snoozeDosesMutationOptions } from "./snooze-doses.ts";
import { takeAsNeededMutationOptions } from "./take-as-needed.ts";
import { takeDosesMutationOptions } from "./take-doses.ts";
import { undoDosesMutationOptions } from "./undo-doses.ts";

const today = "2026-12-04";
const start = new Date("2026-12-04T11:05:00.000Z");
const timeZone = "America/Sao_Paulo";
const undoOfferedFor = 10_000;
const batches = process.env.RANDOM_STORIES
  ? [{ numRuns: Number(process.env.RANDOM_STORIES) }]
  : [1, 2, 3, 4, 5].map((seed) => ({ seed, numRuns: 4 }));

let server: Awaited<ReturnType<typeof createTestApp>>;
let serverBusy = 0;
const session = memorySessionStore();
const elsewhereSession = memorySessionStore();
const person = { email: "ana@example.com", password: "correct horse battery" };

const now = () => vi.getMockedSystemTime()!.toISOString();

const reachServer: typeof fetch = async (input, init) => {
  serverBusy += 1;
  try {
    return await server.fetch(input as Request, init);
  } finally {
    serverBusy -= 1;
  }
};

function connectClient(fetch: typeof globalThis.fetch, store = session) {
  return createCapshugClient("http://capshug.test", {
    fetch,
    session: store,
    language: "en",
    newId: () => crypto.randomUUID(),
    timeZone: () => timeZone,
  });
}

async function serverIdle() {
  do await new Promise((resolve) => setImmediate(resolve));
  while (serverBusy > 0);
}

async function elapse(milliseconds: number) {
  const step = Math.max(10, milliseconds / 10);
  for (let passed = 0; passed < milliseconds; passed += step) {
    await vi.advanceTimersByTimeAsync(step);
    await serverIdle();
  }
}

beforeAll(async () => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
    now: start,
  });
  server = await createTestApp({ now });
  await connectClient(reachServer).signUp(person);
  await connectClient(reachServer, elsewhereSession).signIn(person);
});

beforeEach(() => vi.setSystemTime(start));
afterEach(() => vi.clearAllTimers());
afterAll(async () => {
  vi.useRealTimers();
  await server?.dispose();
});

type Step =
  | { do: "take" | "skip" | "snooze" | "elsewhere_take" | "elsewhere_skip"; pick: number }
  | { do: "as_needed"; amount: number }
  | { do: "undo" | "reopen" | "look_again" }
  | { do: "connect"; to: Connection };

interface Moment {
  readonly step: Step;
  readonly trips: readonly Trip[];
  readonly wait: number;
}

const trip: fc.Arbitrary<Trip> = fc.record({
  delivery: fc.constantFrom("answered", "answered", "request_lost", "answer_lost", "server_down"),
  latency: fc.constantFrom(10, 200, 3000),
});

const pick = fc.nat({ max: 5 });
const onThisPhone: fc.Arbitrary<Step>[] = [
  fc.record({ do: fc.constantFrom("take", "take", "skip", "snooze"), pick }),
  fc.record({ do: fc.constant("as_needed" as const), amount: fc.constantFrom(1, 2) }),
  fc.record({ do: fc.constantFrom("undo", "undo", "reopen", "look_again") }),
  fc.record({
    do: fc.constant("connect" as const),
    to: fc.constantFrom<Connection>("online", "offline", "no_internet"),
  }),
];
const onAnotherPhone: fc.Arbitrary<Step> = fc.record({
  do: fc.constantFrom("elsewhere_take", "elsewhere_skip"),
  pick,
});

function story(...steps: fc.Arbitrary<Step>[]): fc.Arbitrary<Moment[]> {
  return fc.array(
    fc.record({
      step: fc.oneof(...steps),
      trips: fc.array(trip, { maxLength: 4 }),
      wait: fc.constantFrom(20, 20, 100, 1000, 5000),
    }),
    { minLength: 1, maxLength: 10 },
  );
}

function openDoses(day: Today) {
  return [...day.groups.flatMap(({ doses }) => doses), ...day.missed];
}

function summary(day: Today | undefined) {
  if (!day) return undefined;
  const of = (doses: readonly Dose[]) =>
    doses
      .map(({ id, status, version, takenAt, snoozedUntil, amount }) => ({
        id,
        status,
        version,
        takenAt,
        snoozedUntil,
        amount,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
  return { open: of(openDoses(day)), done: of(day.done), left: day.left };
}

function stocks(medicines: readonly Medicine[] | undefined) {
  return medicines?.map(({ name, stock }) => ({ name, stock }));
}

interface Offer {
  readonly doses: readonly Dose[];
  readonly offeredAt: number;
}

async function openPhone(
  network: ReturnType<typeof unreliableNetwork>,
  storage: ReturnType<typeof memoryOfflineStorage>,
) {
  const line = network.phone();
  const client = connectClient(line.fetch);
  const queryClient = createCapshugQueryClient(client);
  queryClient.mount();
  const restored = keepOffline(queryClient, storage, { throttleTime: 100 });
  await elapse(10);
  const watched = [
    new QueryObserver(queryClient, sessionQueryOptions(client)).subscribe(() => {}),
    new QueryObserver(queryClient, dayQueryOptions(client, today)).subscribe(() => {}),
    new QueryObserver(queryClient, medicinesQueryOptions(client)).subscribe(() => {}),
  ];
  return {
    client,
    queryClient,
    day: () => queryClient.getQueryData(dayQueryOptions(client, today).queryKey),
    medicines: () => queryClient.getQueryData(medicinesQueryOptions(client).queryKey),
    run<Data, Variables, Context>(
      options: MutationOptions<Data, Error, Variables, Context>,
      variables: Variables,
    ) {
      return queryClient.getMutationCache().build(queryClient, options).execute(variables);
    },
    async close() {
      line.kill();
      for (const stop of watched) stop();
      queryClient.unmount();
      void restored.then((stop) => stop());
      await serverIdle();
    },
  };
}

async function settled(queryClient: QueryClient) {
  let quiet = 0;
  for (let second = 0; second < 900 && quiet < 3; second += 1) {
    await vi.advanceTimersByTimeAsync(1000);
    await serverIdle();
    quiet = queryClient.isMutating() + queryClient.isFetching() === 0 ? quiet + 1 : 0;
  }
  expect(quiet, "the phone never finished sending").toBe(3);
}

async function live(moments: readonly Moment[]) {
  vi.clearAllTimers();
  vi.setSystemTime(start);
  const direct = connectClient(reachServer);
  const elsewhere = connectClient(reachServer, elsewhereSession);
  for (const { id } of await direct.listMedicines()) await direct.deleteMedicine(id);
  await direct.createMedicine({
    id: direct.newId(),
    name: "Losartana",
    form: "pill",
    stock: 2,
    schedules: [daily(direct.newId(), ["08:00", "14:00", "20:00"])],
  });
  const dipirona = await direct.createMedicine({
    id: direct.newId(),
    name: "Dipirona",
    form: "pill",
    stock: 3,
    schedules: [asNeeded(direct.newId())],
  });

  const network = unreliableNetwork(reachServer);
  network.connect("online");
  const storage = memoryOfflineStorage();
  let phone = await openPhone(network, storage);
  await settled(phone.queryClient);

  let offer: Offer | undefined;
  const refusals: { step: string; error: unknown }[] = [];
  const meant = new Map<string, "taken" | "skipped" | "open">();

  function record(step: "take" | "skip", dose: Dose, recording: Promise<DoseChanges>) {
    const status = step === "take" ? ("taken" as const) : ("skipped" as const);
    meant.set(dose.id, status);
    const made: Offer = {
      doses: [{ ...dose, status, version: dose.version + 1 }],
      offeredAt: Date.parse(now()),
    };
    offer = made;
    recording.then(
      ({ applied }) => {
        if (offer === made && !applied?.includes(dose.id)) offer = undefined;
      },
      (error: unknown) => {
        if (offer === made) offer = undefined;
        refusals.push({ step, error });
      },
    );
  }

  async function act(step: Step) {
    const day = phone.day();
    const open = day ? openDoses(day) : [];
    const dose = "pick" in step ? open[step.pick % open.length] : undefined;
    const version = dose && { id: dose.id, version: dose.version };
    switch (step.do) {
      case "take":
        if (dose && version)
          record(
            "take",
            dose,
            phone.run(takeDosesMutationOptions(phone.client), {
              doses: [version],
              takenAt: now(),
            }),
          );
        return;
      case "skip":
        if (dose && version)
          record(
            "skip",
            dose,
            phone.run(skipDosesMutationOptions(phone.client), { doses: [version] }),
          );
        return;
      case "snooze":
        if (version)
          phone
            .run(snoozeDosesMutationOptions(phone.client), {
              doses: [version],
              minutes: 15,
              snoozedAt: now(),
            })
            .catch((error: unknown) => refusals.push({ step: "snooze", error }));
        return;
      case "as_needed": {
        const id = phone.client.newId();
        meant.set(id, "taken");
        phone
          .run(takeAsNeededMutationOptions(phone.client), {
            medicineId: dipirona.id,
            dose: { id, amount: step.amount, takenAt: now() },
          })
          .catch((error: unknown) => refusals.push({ step: "as_needed", error }));
        return;
      }
      case "undo": {
        const undoing = offer;
        if (!undoing || Date.parse(now()) - undoing.offeredAt > undoOfferedFor) return;
        offer = undefined;
        const undone = undoing.doses[0]!;
        const recorded = meant.get(undone.id);
        meant.set(undone.id, "open");
        phone
          .run(undoDosesMutationOptions(phone.client), {
            doses: undoing.doses.map(({ id, version: at }) => ({ id, version: at })),
            restore: { date: today, doses: undoing.doses },
          })
          .catch((error: unknown) => {
            if (recorded && meant.get(undone.id) === "open") meant.set(undone.id, recorded);
            refusals.push({ step: "undo", error });
          });
        return;
      }
      case "reopen":
        await elapse(500);
        await phone.close();
        offer = undefined;
        phone = await openPhone(network, storage);
        return;
      case "look_again":
        focusManager.setFocused(false);
        focusManager.setFocused(true);
        return;
      case "connect":
        network.connect(step.to);
        return;
      case "elsewhere_take":
        if (version) await elsewhere.takeDoses({ doses: [version] }).catch(() => undefined);
        return;
      case "elsewhere_skip":
        if (version) await elsewhere.skipDoses({ doses: [version] }).catch(() => undefined);
        return;
    }
  }

  for (const { step, trips, wait } of moments) {
    network.plan(trips);
    await act(step);
    await elapse(wait);
  }

  network.plan([]);
  network.connect("online");
  await settled(phone.queryClient);
  const shown = { day: summary(phone.day()), stocks: stocks(phone.medicines()) };
  void phone.queryClient.invalidateQueries();
  await settled(phone.queryClient);
  const refreshed = { day: summary(phone.day()), stocks: stocks(phone.medicines()) };
  const saved = {
    day: summary(await direct.day(today)),
    stocks: stocks(await direct.listMedicines()),
  };
  await phone.close();
  return { shown, refreshed, saved, refusals, meant };
}

function savedStatus(day: ReturnType<typeof summary>, id: string) {
  const done = day?.done.find((dose) => dose.id === id);
  if (done) return done.status;
  return day?.open.some((dose) => dose.id === id) ? "open" : "gone";
}

test.each(batches)(
  "alone on a bad connection, the phone ends up showing what the server saved and what the person did %o",
  async (batch) => {
    await fc.assert(
      fc.asyncProperty(story(...onThisPhone), async (moments) => {
        const { shown, saved, refusals, meant } = await live(moments);
        expect(refusals.map(({ step, error }) => `${step}: ${String(error)}`)).toEqual([]);
        expect(shown).toEqual(saved);
        for (const [id, status] of meant) expect(savedStatus(saved.day, id)).toBe(status);
      }),
      batch,
    );
  },
);

test.each(batches)(
  "with another phone changing the same doses, opening the app again shows what the server saved %o",
  async (batch) => {
    await fc.assert(
      fc.asyncProperty(story(...onThisPhone, onAnotherPhone), async (moments) => {
        const { refreshed, saved } = await live(moments);
        expect(refreshed).toEqual(saved);
      }),
      batch,
    );
  },
);
