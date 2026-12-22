import {
  timeZoneHeader,
  type CreateMedicine,
  type Medicine,
  type Person,
  type ScheduleInput,
  type WidgetSnapshot,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const clock = { now: "2026-12-04T10:00:00.000Z" };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = "2026-12-04T10:00:00.000Z";
  await server.reset();
});

const saoPaulo = "America/Sao_Paulo";
const tokyo = "Asia/Tokyo";

async function signUp() {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email: "ana@example.com", password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  return response.headers.get("set-auth-token") ?? "";
}

async function accountIdOf(token: string) {
  const response = await call(token, "GET", "/auth/get-session");
  return ((await response.json()) as { user: { id: string } }).user.id;
}

function call(token: string, method: string, path: string, body?: unknown) {
  return server.fetch(`${testOrigin}/api${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function daily(times: string[]): ScheduleInput {
  return {
    id: crypto.randomUUID(),
    kind: "times",
    startsOn: "2026-12-01",
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

async function create(
  token: string,
  name: string,
  times: string[],
  timeZone = saoPaulo,
  stock: number | null = 30,
  personId?: string,
) {
  const response = await server.fetch(`${testOrigin}/api/medicines`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      [timeZoneHeader]: timeZone,
    },
    body: JSON.stringify({
      id: crypto.randomUUID(),
      name,
      form: "pill",
      stock,
      personId,
      schedules: [daily(times)],
    } satisfies CreateMedicine),
  });
  expect(response.status).toBe(201);
  return (await response.json()) as Medicine;
}

async function snapshot(token: string) {
  const response = await call(token, "GET", "/widgets/snapshot");
  expect(response.status).toBe(200);
  return (await response.json()) as WidgetSnapshot;
}

async function upcoming(token: string) {
  return (await snapshot(token)).doses.map(({ name, localDue }) => `${localDue} ${name}`);
}

test("SYS-1: the widget gets every dose still to take through the end of tomorrow, earliest first, with its name", async () => {
  const token = await signUp();
  await create(token, "Losartana", ["08:00", "20:00"]);
  await create(token, "Atenolol", ["08:00"]);

  const read = await snapshot(token);
  expect(read.timeZone).toBe(saoPaulo);
  expect(read.doses.map(({ name, localDue }) => `${localDue} ${name}`)).toEqual([
    "2026-12-04T08:00 Atenolol",
    "2026-12-04T08:00 Losartana",
    "2026-12-04T20:00 Losartana",
    "2026-12-05T08:00 Atenolol",
    "2026-12-05T08:00 Losartana",
    "2026-12-05T20:00 Losartana",
  ]);
  expect(read.doses[0]).toMatchObject({
    dueAt: "2026-12-04T11:00:00.000Z",
    missedAt: "2026-12-05T11:00:00.000Z",
    version: 1,
  });
  expect(read.doses[2]?.missedAt).toBe("2026-12-05T11:00:00.000Z");
});

test("SYS-1: 'tomorrow' ends at midnight on the person's wall clock, not the server's", async () => {
  const token = await signUp();
  await create(token, "Losartana", ["08:00", "20:00"]);
  clock.now = "2026-12-05T02:30:00.000Z";

  expect(await upcoming(token)).toEqual([
    "2026-12-04T20:00 Losartana",
    "2026-12-05T08:00 Losartana",
    "2026-12-05T20:00 Losartana",
  ]);
});

test("SYS-1: in Tokyo the same instant is the next late morning, so its 08:00 is late and tomorrow runs through the 6th", async () => {
  const token = await signUp();
  await create(token, "Losartana", ["08:00", "20:00"], tokyo);
  clock.now = "2026-12-05T02:30:00.000Z";

  const read = await snapshot(token);
  expect(read.timeZone).toBe(tokyo);
  expect(read.doses.map(({ localDue }) => localDue)).toEqual([
    "2026-12-05T08:00",
    "2026-12-05T20:00",
    "2026-12-06T08:00",
    "2026-12-06T20:00",
  ]);
  expect(read.doses[0]?.dueAt).toBe("2026-12-04T23:00:00.000Z");
});

test("SYS-3 and SYS-4: only offer Take between Today’s early and very late warnings", async () => {
  const token = await signUp();
  await create(token, "Losartana", ["08:00", "16:00"]);
  await create(token, "Metformina", ["08:00"]);

  const [morning, dailyDose] = (await snapshot(token)).doses;
  expect(morning).toMatchObject({
    name: "Losartana",
    dueAt: "2026-12-04T11:00:00.000Z",
    takeFrom: "2026-12-04T10:30:00.000Z",
    takeUntil: "2026-12-04T18:12:00.000Z",
  });

  expect(dailyDose).toMatchObject({
    name: "Metformina",
    takeFrom: "2026-12-04T10:30:00.000Z",
    takeUntil: "2026-12-05T08:36:00.000Z",
  });

  clock.now = "2026-12-04T18:30:00.000Z";
  expect((await snapshot(token)).doses[0]).toEqual(morning);
});

test("SYS-3: a dose taken leaves the widget, and a paused medicine isn't offered", async () => {
  const token = await signUp();
  await create(token, "Losartana", ["08:00"]);
  const atenolol = await create(token, "Atenolol", ["08:00"]);
  const [first] = (await snapshot(token)).doses;
  if (!first) throw new Error("Expected a dose to take.");

  const taken = await call(token, "POST", "/doses/take", {
    doses: [{ id: first.id, version: first.version }],
  });
  expect(taken.status).toBe(200);
  await call(token, "POST", `/medicines/${atenolol.id}/pause`, { until: null });

  expect(await upcoming(token)).toEqual([
    "2026-12-04T08:00 Losartana",
    "2026-12-05T08:00 Losartana",
  ]);
});

test("SYS-3: without a subscription the widget still reads, and its Take is refused with the code it words", async () => {
  server.store.subscribeEveryone = false;
  const token = await signUp();
  const accountId = await accountIdOf(token);
  server.store.subscribe(accountId, "2026-12-04T10:30:00.000Z");
  await create(token, "Losartana", ["08:00"]);
  server.store.subscribers.delete(accountId);
  clock.now = "2026-12-04T11:05:00.000Z";

  const read = await snapshot(token);
  expect(read.subscriptionRequired).toBe(true);
  const [dose] = read.doses;
  if (!dose) throw new Error("Expected a dose to take.");
  const refused = await call(token, "POST", "/doses/take", {
    doses: [{ id: dose.id, version: dose.version }],
  });
  expect(refused.status).toBe(402);
  expect(await refused.json()).toEqual({ error: "subscription_required" });
});

test("SYS-2: the widget gets every medicine that isn't archived, with its stock and whether it runs low", async () => {
  const token = await signUp();
  await create(token, "Losartana", ["08:00", "20:00"], saoPaulo, 5);
  const atenolol = await create(token, "Atenolol", ["08:00"]);
  const vitamina = await create(token, "Vitamina D", ["08:00"], saoPaulo, null);
  const dipirona = await create(token, "Dipirona", ["08:00"]);
  await call(token, "POST", `/medicines/${atenolol.id}/pause`, { until: null });
  await call(token, "POST", `/medicines/${dipirona.id}/archive`);

  expect((await snapshot(token)).medicines).toEqual([
    expect.objectContaining({ name: "Losartana", paused: false, stock: 5, runningLow: true }),
    {
      id: vitamina.id,
      name: "Vitamina D",
      person: null,
      paused: false,
      asNeeded: false,
      stock: null,
      stockUnit: "pill",
      runningLow: false,
      runsOut: null,
    },
    expect.objectContaining({ id: atenolol.id, name: "Atenolol", paused: true, runningLow: false }),
  ]);
  expect((await snapshot(token)).medicines[0]?.runsOut).toEqual({ kind: "inDays", days: 2 });
});

test("SYS-2: the widget gets what each medicine's stock is counted in", async () => {
  const token = await signUp();
  await create(token, "Losartana", ["08:00"]);
  for (const [name, form, unit] of [
    ["Xarope", "liquid", "ml"],
    ["Insulina", "injection", "iu"],
    ["Ozempic", "injection", "count"],
    ["Pomada", "cream", "g"],
  ] as const) {
    const response = await call(token, "POST", "/medicines", {
      id: crypto.randomUUID(),
      name,
      form,
      unit,
      stock: 10,
      schedules: [daily(["08:00"])],
    } satisfies CreateMedicine);
    expect(response.status).toBe(201);
  }

  expect(
    Object.fromEntries((await snapshot(token)).medicines.map((it) => [it.name, it.stockUnit])),
  ).toEqual({ Losartana: "pill", Xarope: "ml", Insulina: "iu", Ozempic: "injection", Pomada: "g" });
});

test("SYS-4: an as-needed medicine is marked as one, so Siri asks for the amount instead of taking a scheduled dose", async () => {
  const token = await signUp();
  await create(token, "Losartana", ["08:00"]);
  const created = await call(token, "POST", "/medicines", {
    id: crypto.randomUUID(),
    name: "Dipirona",
    form: "pill",
    schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-04" }],
  } satisfies CreateMedicine);
  expect(created.status).toBe(201);

  expect((await snapshot(token)).medicines.map(({ name, asNeeded }) => [name, asNeeded])).toEqual([
    ["Losartana", false],
    ["Dipirona", true],
  ]);
});

test("a new account's widget has nothing to show, and a signed-out widget is asked to sign in", async () => {
  const token = await signUp();
  expect(await snapshot(token)).toEqual({
    timeZone: null,
    doses: [],
    medicines: [],
    subscriptionRequired: false,
  });

  const signedOut = await server.fetch(`${testOrigin}/api/widgets/snapshot`);
  expect(signedOut.status).toBe(401);
});

test("PPL-2: each dose and medicine says who takes it, and nobody for the account holder", async () => {
  const token = await signUp();
  await create(token, "Losartana", ["08:00"]);
  const mother = (await (
    await call(token, "POST", "/people", { id: crypto.randomUUID(), name: "Mãe" })
  ).json()) as Person;
  await create(token, "Losartana", ["08:00"], saoPaulo, 30, mother.id);

  const { doses, medicines } = await snapshot(token);
  expect(medicines.map(({ name, person }) => [name, person]).sort()).toEqual(
    [
      ["Losartana", null],
      ["Losartana", "Mãe"],
    ].sort(),
  );
  const today = doses.filter(({ localDue }) => localDue === "2026-12-04T08:00");
  expect(today).toHaveLength(2);
  expect(today.find(({ personId }) => personId === mother.id)?.person).toBe("Mãe");
  expect(today.find(({ personId }) => personId !== mother.id)?.person).toBeNull();
});
