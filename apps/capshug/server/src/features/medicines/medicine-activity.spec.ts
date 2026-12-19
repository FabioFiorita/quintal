import {
  medicineActivitySchema,
  timeZoneHeader,
  type CreateMedicine,
  type Medicine,
  type MedicineActivity,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const created = "2026-12-04T10:00:00.000Z";
const afternoon = "2026-12-04T19:30:00.000Z";
const nextMorning = "2026-12-05T11:30:00.000Z";
const clock = { now: created };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = created;
  await server.reset();
});

const hourly = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];

async function signUp(email = "ana@example.com") {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  const { user } = (await response.json()) as { user: { id: string } };
  return { token: response.headers.get("set-auth-token") ?? "", accountId: user.id };
}

function request(token: string, method: string, path: string, body?: unknown) {
  return [
    `${testOrigin}/api${path}`,
    {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        [timeZoneHeader]: "America/Sao_Paulo",
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  ] as const;
}

function call(token: string, method: string, path: string, body?: unknown) {
  return server.fetch(...request(token, method, path, body));
}

async function create(token: string, overrides: Partial<CreateMedicine> = {}) {
  const response = await call(token, "POST", "/medicines", {
    id: crypto.randomUUID(),
    name: "Losartana",
    form: "pill",
    stock: 30,
    schedules: [
      {
        id: crypto.randomUUID(),
        kind: "times",
        startsOn: "2026-12-04",
        times: hourly.map((time) => ({ time, amount: 1 })),
        every: 1,
        unit: "day",
      },
    ],
    ...overrides,
  } satisfies CreateMedicine);
  expect(response.status).toBe(201);
  return (await response.json()) as Medicine;
}

function asNeeded(): Partial<CreateMedicine> {
  return {
    name: "Dipirona",
    schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-12-04" }],
  };
}

async function activity(token: string, medicineId: string) {
  const response = await call(token, "GET", `/medicines/${medicineId}/activity`);
  expect(response.status).toBe(200);
  return medicineActivitySchema.parse(await response.json());
}

async function changed(token: string, path: string, body?: unknown) {
  const response = await call(token, "POST", path, body);
  expect(response.ok).toBe(true);
}

async function refill(token: string, medicineId: string, occurredAt: string) {
  const id = crypto.randomUUID();
  await changed(token, `/medicines/${medicineId}/stock`, {
    id,
    kind: "refill",
    quantity: 30,
    priceCents: 2490,
    currency: "BRL",
    occurredAt,
  });
  return id;
}

async function doseAt(medicineId: string, localDue: string) {
  const dose = (await server.doseRows(medicineId)).find((row) => row.localDue === localDue);
  if (!dose) throw new Error(`No dose due at ${localDue}`);
  return dose;
}

function dosesOf({ doses }: MedicineActivity) {
  return doses.map(({ localDue, status }) => [localDue.slice(5), status]);
}

async function errorOf(response: Response) {
  return { status: response.status, ...((await response.json()) as object) };
}

test("MPG-1: the latest 7 doses taken, skipped or missed come newest first, leaving out late and upcoming ones", async () => {
  const { token } = await signUp();
  const made = await create(token);
  const other = await create(token, asNeeded());
  clock.now = afternoon;
  const fifteen = await doseAt(made.id, "2026-12-04T15:00");
  const fourteen = await doseAt(made.id, "2026-12-04T14:00");
  await changed(token, "/doses/take", { doses: [{ id: fifteen.id, version: 1 }] });
  await changed(token, "/doses/skip", { doses: [{ id: fourteen.id, version: 1 }] });
  await changed(token, `/medicines/${other.id}/doses`, { id: crypto.randomUUID(), amount: 1 });

  const now = await activity(token, made.id);
  expect(dosesOf(now)).toEqual([
    ["12-04T15:00", "taken"],
    ["12-04T14:00", "skipped"],
    ["12-04T13:00", "missed"],
    ["12-04T12:00", "missed"],
    ["12-04T11:00", "missed"],
    ["12-04T10:00", "missed"],
    ["12-04T09:00", "missed"],
  ]);
  expect(now.doses[0]).toMatchObject({
    id: fifteen.id,
    medicineId: made.id,
    takenAt: afternoon,
    timing: "late",
    version: 2,
  });
  expect((await activity(token, other.id)).doses).toMatchObject([
    { status: "taken", source: "as_needed", takenAt: afternoon },
  ]);

  clock.now = nextMorning;
  const sixteen = await doseAt(made.id, "2026-12-04T16:00");
  expect(sixteen.status).toBe("pending");
  expect(dosesOf(await activity(token, made.id))).toEqual([
    ["12-04T16:00", "missed"],
    ["12-04T15:00", "taken"],
    ["12-04T14:00", "skipped"],
    ["12-04T13:00", "missed"],
    ["12-04T12:00", "missed"],
    ["12-04T11:00", "missed"],
    ["12-04T10:00", "missed"],
  ]);
});

test("MPG-1: the latest 7 refills come newest bought first, leaving out the opening count, corrections and doses", async () => {
  const { token } = await signUp();
  const made = await create(token);
  const other = await create(token, asNeeded());
  clock.now = afternoon;
  await changed(token, "/doses/take", {
    doses: [{ id: (await doseAt(made.id, "2026-12-04T15:00")).id, version: 1 }],
  });
  await changed(token, `/medicines/${made.id}/stock`, {
    id: crypto.randomUUID(),
    kind: "adjust",
    count: 50,
  });
  await refill(token, other.id, "2026-12-04T15:00:00.000Z");
  const first = await refill(token, made.id, "2026-12-01T12:00:00.000Z");
  const second = await refill(token, made.id, "2026-12-02T12:00:00.000Z");
  const sameMorning = await refill(token, made.id, "2026-12-03T09:00:00.000Z");
  const sameMorningLater = await refill(token, made.id, "2026-12-03T09:00:00.000Z");
  const fifth = await refill(token, made.id, "2026-12-04T12:00:00.000Z");
  const sixth = await refill(token, made.id, "2026-12-04T13:00:00.000Z");
  const latest = await refill(token, made.id, "2026-12-04T14:00:00.000Z");
  await refill(token, made.id, "2026-11-20T12:00:00.000Z");

  const { refills } = await activity(token, made.id);
  expect(refills.map(({ id }) => id)).toEqual([
    latest,
    sixth,
    fifth,
    sameMorningLater,
    sameMorning,
    second,
    first,
  ]);
  expect(refills[0]).toEqual({
    id: latest,
    medicineId: made.id,
    quantity: 30,
    priceCents: 2490,
    currency: "BRL",
    occurredAt: "2026-12-04T14:00:00.000Z",
  });
  expect((await server.movementRows(made.id)).map(({ kind }) => kind)).toEqual(
    expect.arrayContaining(["adjust", "dose", "refill"]),
  );
});

test("MPG-1: a medicine with nothing recorded yet answers empty lists", async () => {
  const { token } = await signUp();
  const made = await create(token);
  expect(await activity(token, made.id)).toEqual({ doses: [], refills: [], pauses: [] });
});

test("MPG-1: paused and archived medicines keep their activity", async () => {
  const { token } = await signUp();
  const paused = await create(token);
  const archived = await create(token, { name: "Atenolol" });
  clock.now = afternoon;
  await refill(token, paused.id, "2026-12-04T12:00:00.000Z");
  await refill(token, archived.id, "2026-12-04T12:00:00.000Z");
  await changed(token, `/medicines/${paused.id}/pause`, { until: null });
  await changed(token, `/medicines/${archived.id}/archive`);
  for (const medicine of [paused, archived]) {
    const read = await activity(token, medicine.id);
    expect(read.doses).toHaveLength(7);
    expect(read.refills).toHaveLength(1);
  }
});

test("MPG-1: another account's medicine or an unknown one is not found, and signed out is refused", async () => {
  const ana = await signUp();
  const bia = await signUp("bia@example.com");
  const made = await create(ana.token);
  expect(await errorOf(await call(bia.token, "GET", `/medicines/${made.id}/activity`))).toEqual({
    status: 404,
    error: "medicine_not_found",
  });
  expect(
    await errorOf(await call(ana.token, "GET", `/medicines/${crypto.randomUUID()}/activity`)),
  ).toEqual({ status: 404, error: "medicine_not_found" });
  expect(await errorOf(await call("", "GET", `/medicines/${made.id}/activity`))).toEqual({
    status: 401,
    error: "not_signed_in",
  });
});

test("SUB-1: a lapsed subscriber still reads a medicine's activity", async () => {
  server.store.subscribeEveryone = false;
  const ana = await signUp();
  server.store.subscribe(ana.accountId, afternoon);
  const made = await create(ana.token);
  const refillId = await refill(ana.token, made.id, "2026-12-04T09:00:00.000Z");
  server.store.subscribers.delete(ana.accountId);
  clock.now = afternoon;

  const lapsed = await activity(ana.token, made.id);
  expect(lapsed.refills.map(({ id }) => id)).toEqual([refillId]);
  expect(lapsed.doses).toHaveLength(7);
  expect(
    await errorOf(
      await call(ana.token, "POST", `/medicines/${made.id}/stock`, {
        id: crypto.randomUUID(),
        kind: "adjust",
        count: 10,
      }),
    ),
  ).toMatchObject({ status: 402 });
});

test("reading a medicine's activity goes through indexes, never a whole table or a sort", async () => {
  const { token } = await signUp();
  const made = await create(token);
  clock.now = afternoon;
  await refill(token, made.id, "2026-12-04T12:00:00.000Z");
  const { response, plans } = await server.queryPlansOf(
    ...request(token, "GET", `/medicines/${made.id}/activity`),
  );
  expect(response.status).toBe(200);
  expect(plans.length).toBeGreaterThanOrEqual(3);
  expect(
    plans.filter(({ plan }) =>
      plan.some((step) => /^SCAN |USE TEMP B-TREE/.test(step) && !/CONSTANT ROW/.test(step)),
    ),
  ).toEqual([]);
});
