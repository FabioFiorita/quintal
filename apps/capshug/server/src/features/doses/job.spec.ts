import { timeZoneHeader, type CreateMedicine, type Medicine } from "@capshug/contracts";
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

async function signUp(email: string) {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  return response.headers.get("set-auth-token") ?? "";
}

async function create(email: string, timeZone = saoPaulo, times = ["08:00"]) {
  const token = await signUp(email);
  const response = await server.fetch(`${testOrigin}/api/medicines`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      [timeZoneHeader]: timeZone,
    },
    body: JSON.stringify({
      id: crypto.randomUUID(),
      name: "Losartana",
      form: "pill",
      schedules: [
        {
          id: crypto.randomUUID(),
          kind: "times",
          startsOn: "2026-12-01",
          times: times.map((time) => ({ time, amount: 1 })),
          every: 1,
          unit: "day",
        },
      ],
    } satisfies CreateMedicine),
  });
  expect(response.status).toBe(201);
  return (await response.json()) as Medicine;
}

async function days(medicineId: string) {
  const rows = await server.doseRows(medicineId);
  return rows.map(({ localDue, status }) => `${localDue} ${status}`);
}

async function lastDue(medicineId: string) {
  return (await server.doseRows(medicineId)).at(-1)?.localDue;
}

test("a person who hasn't opened the app for 4 days still has 3 days ahead", async () => {
  const made = await create("ana@example.com");
  expect(await lastDue(made.id)).toBe("2026-12-07T08:00");

  await server.runJob("2026-12-08T10:00:00.000Z");

  expect(await days(made.id)).toEqual([
    "2026-12-04T08:00 missed",
    "2026-12-05T08:00 missed",
    "2026-12-06T08:00 missed",
    "2026-12-07T08:00 pending",
    "2026-12-08T08:00 pending",
    "2026-12-09T08:00 pending",
    "2026-12-10T08:00 pending",
    "2026-12-11T08:00 pending",
  ]);
});

test("running twice, one after the other or at once, changes nothing more", async () => {
  const made = await create("ana@example.com");
  await create("bia@example.com");
  const at = "2026-12-08T10:00:00.000Z";

  await Promise.all([server.runJob(at), server.runJob(at)]);
  const once = await server.doseRows(made.id);
  await server.runJob(at);
  await server.runJob("2026-12-08T10:01:00.000Z");

  expect(once.map(({ localDue }) => localDue)).toEqual([
    "2026-12-04T08:00",
    "2026-12-05T08:00",
    "2026-12-06T08:00",
    "2026-12-07T08:00",
    "2026-12-08T08:00",
    "2026-12-09T08:00",
    "2026-12-10T08:00",
    "2026-12-11T08:00",
  ]);
  expect(await server.doseRows(made.id)).toEqual(once);
});

test("each person is planned in their own time zone, once their own day begins", async () => {
  const inSaoPaulo = await create("ana@example.com", saoPaulo);
  const inTokyo = await create("kenji@example.com", tokyo);
  const ends = async () => [await lastDue(inSaoPaulo.id), await lastDue(inTokyo.id)];

  await server.runJob("2026-12-04T16:00:00.000Z");
  expect(await ends()).toEqual(["2026-12-07T08:00", "2026-12-08T08:00"]);

  await server.runJob("2026-12-05T02:59:00.000Z");
  expect(await ends()).toEqual(["2026-12-07T08:00", "2026-12-08T08:00"]);

  await server.runJob("2026-12-05T03:00:00.000Z");
  expect(await ends()).toEqual(["2026-12-08T08:00", "2026-12-08T08:00"]);

  await server.runJob("2026-12-05T15:00:00.000Z");
  expect(await ends()).toEqual(["2026-12-08T08:00", "2026-12-09T08:00"]);
});

test("the job reads and writes through indexes, never a whole table", async () => {
  await create("ana@example.com", saoPaulo, ["08:00", "20:00"]);
  await create("kenji@example.com", tokyo);

  const statements = await server.jobQueryPlans("2026-12-08T10:00:00.000Z");

  expect(statements.length).toBeGreaterThan(0);
  expect(
    statements.filter(({ plan }) =>
      plan.some((step) => /^SCAN (?!CONSTANT ROW|\d+-ROW VALUES CLAUSE)/.test(step)),
    ),
  ).toEqual([]);
});

test("an account whose doses can't be planned is reported as the doses job, without the account, and the others still plan", async () => {
  await create("ana@example.com");
  const fine = await create("bia@example.com");
  const before = server.errorReports().length;
  const ana = await server.db
    .prepare("SELECT id FROM user WHERE email = ?")
    .bind("ana@example.com")
    .first<{ id: string }>();
  const failsFor = ana?.id;
  const failing = new Proxy(server.db, {
    get(target, key) {
      if (key !== "prepare") {
        const value: unknown = Reflect.get(target, key, target);
        return typeof value === "function" ? value.bind(target) : value;
      }
      return (query: string) => {
        const statement = target.prepare(query);
        if (!/from "schedules"/i.test(query)) return statement;
        return new Proxy(statement, {
          get(inner, name) {
            if (name !== "bind") {
              const value: unknown = Reflect.get(inner, name, inner);
              return typeof value === "function" ? value.bind(inner) : value;
            }
            return (...params: unknown[]) => {
              if (params.includes(failsFor)) throw new Error("D1_ERROR: no such table: schedules");
              return inner.bind(...params);
            };
          },
        });
      };
    },
  });

  await server.runJob("2026-12-08T10:00:00.000Z", failing);

  expect(await lastDue(fine.id)).toBe("2026-12-11T08:00");
  const reports = server.errorReports().slice(before);
  expect(reports).toContainEqual({
    message: "D1_ERROR: no such table: schedules",
    where: "job",
    task: "doses",
  });
  expect(JSON.stringify(reports)).not.toMatch(/ana@example\.com|bia@example\.com/);
});
