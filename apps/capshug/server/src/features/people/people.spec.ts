import {
  timeZoneHeader,
  type Achievements,
  type CreateMedicine,
  type DoseChanges,
  type History,
  type Medicine,
  type Person,
  type RegisterDevice,
  type Report,
  type Rhythm,
  type RhythmMonth,
  type RhythmProfile,
  type Today,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { extractText, getDocumentProxy } from "unpdf";
import { afterAll, beforeEach, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const today = "2026-12-04";
const morning = "2026-12-04T10:00:00.000Z";
const clock = { now: morning };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());
beforeEach(async () => {
  clock.now = morning;
  await server.reset();
});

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

function call(token: string, method: string, path: string, body?: unknown) {
  return server.fetch(`${testOrigin}/api${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      [timeZoneHeader]: "America/Sao_Paulo",
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function json<T>(response: Response, status = 200) {
  expect(response.status).toBe(status);
  return (await response.json()) as T;
}

async function addPerson(token: string, name = "Mãe") {
  return json<Person>(await call(token, "POST", "/people", { id: crypto.randomUUID(), name }), 201);
}

async function addMedicine(token: string, name: string, extra: Partial<CreateMedicine> = {}) {
  return json<Medicine>(
    await call(token, "POST", "/medicines", {
      id: crypto.randomUUID(),
      name,
      form: "pill",
      stock: 30,
      schedules: [
        {
          id: crypto.randomUUID(),
          kind: "times",
          startsOn: today,
          times: [{ time: "08:00", amount: 1 }],
          every: 1,
          unit: "day",
        },
      ],
      ...extra,
    } satisfies CreateMedicine),
    201,
  );
}

async function household() {
  const ana = await signUp();
  const own = await addMedicine(ana.token, "Omeprazol");
  const mother = await addPerson(ana.token);
  const hers = await addMedicine(ana.token, "Losartana", { personId: mother.id });
  const [self] = await json<Person[]>(await call(ana.token, "GET", "/people"));
  return { ...ana, own, hers, mother, self: self! };
}

async function readToday(token: string, query = "") {
  return json<Today>(await call(token, "GET", `/today?date=${today}${query}`));
}

function medicinesIn(day: Today) {
  return [...day.groups.flatMap(({ doses }) => doses), ...day.missed, ...day.done]
    .map(({ medicineId }) => medicineId)
    .sort();
}

async function takeAll(token: string, day: Today) {
  const doses = day.groups.flatMap((group) => group.doses);
  return json<DoseChanges>(
    await call(token, "POST", "/doses/take", {
      doses: doses.map(({ id, version }) => ({ id, version })),
    }),
  );
}

async function stockOf(token: string, medicineId: string) {
  const medicines = await json<Medicine[]>(await call(token, "GET", "/medicines"));
  return medicines.find(({ id }) => id === medicineId)?.stock;
}

test("PPL-2: Today answers for everyone or for one person, and taking hers leaves the holder's", async () => {
  const { token, own, hers, mother, self } = await household();
  clock.now = "2026-12-04T11:05:00.000Z";
  expect(medicinesIn(await readToday(token))).toEqual([own.id, hers.id].sort());
  expect(medicinesIn(await readToday(token, `&personId=${self.id}`))).toEqual([own.id]);
  const herDay = await readToday(token, `&personId=${mother.id}`);
  expect(medicinesIn(herDay)).toEqual([hers.id]);
  expect(herDay.left).toBe(1);

  await takeAll(token, herDay);
  expect(await stockOf(token, hers.id)).toBe(29);
  expect(await stockOf(token, own.id)).toBe(30);
  expect((await readToday(token, `&personId=${self.id}`)).left).toBe(1);
  expect((await readToday(token, `&personId=${mother.id}`)).left).toBe(0);
});

test("PPL-2: everyone's Today places a dose from another time zone on the holder's day and clock", async () => {
  const { token, hers, mother } = await household();
  await json(await call(token, "PATCH", `/people/${mother.id}`, { timeZone: "Asia/Tokyo" }));
  const day = await readToday(token);
  const group = day.groups.find(({ doses }) =>
    doses.some(({ medicineId }) => medicineId === hers.id),
  );
  expect(group).toMatchObject({ dueAt: "2026-12-04T23:00:00.000Z", time: "20:00" });
  expect(group?.doses[0]?.localDue).toBe("2026-12-05T08:00");
  const herTomorrow = await json<Today>(
    await call(token, "GET", `/today?date=2026-12-05&personId=${mother.id}`),
  );
  expect(herTomorrow.groups[0]).toMatchObject({
    dueAt: "2026-12-04T23:00:00.000Z",
    time: "08:00",
  });
});

test("PPL-2: history, reports, the PDF and the streak each count one person's doses and refills", async () => {
  const { token, own, hers, mother, self } = await household();
  clock.now = "2026-12-04T11:05:00.000Z";
  await takeAll(token, await readToday(token, `&personId=${mother.id}`));
  await json(
    await call(token, "POST", `/medicines/${hers.id}/stock`, {
      id: crypto.randomUUID(),
      kind: "refill",
      quantity: 30,
      priceCents: 1990,
      currency: "BRL",
    }),
  );

  const historyOf = async (personId: string) =>
    json<History>(await call(token, "GET", `/history?date=${today}&personId=${personId}`));
  expect(await historyOf(mother.id)).toMatchObject({
    doses: [{ medicineId: hers.id, status: "taken" }],
    refills: [{ medicineId: hers.id }],
  });
  expect(await historyOf(self.id)).toMatchObject({
    doses: [{ medicineId: own.id }],
    refills: [],
  });

  const reportOf = async (query: string) =>
    json<Report>(await call(token, "GET", `/reports?period=week&${query}`));
  const herReport = await reportOf(`personId=${mother.id}`);
  expect(herReport.byMedicine.map(({ medicineId }) => medicineId)).toEqual([hers.id]);
  expect(herReport).toMatchObject({ outcomes: { onTime: 1 }, streakDays: 1 });
  expect(herReport.spending).toMatchObject([{ currency: "BRL", totalCents: 1990 }]);
  const ownReport = await reportOf(`personId=${self.id}`);
  expect(ownReport.byMedicine.map(({ medicineId }) => medicineId)).toEqual([own.id]);
  expect(ownReport).toMatchObject({ outcomes: { onTime: 0 }, streakDays: 0, spending: [] });
  expect(
    await json(
      await call(token, "GET", `/reports?period=week&personId=${self.id}&medicineId=${hers.id}`),
      404,
    ),
  ).toEqual({ error: "medicine_not_found" });

  const rhythmOf = async (personId: string) =>
    json<Rhythm>(await call(token, "GET", `/rhythm?personId=${personId}`));
  expect(await rhythmOf(mother.id)).toMatchObject({ takenTotal: 1, streak: { current: 1 } });
  expect(await rhythmOf(self.id)).toMatchObject({ takenTotal: 0, streak: { current: 0 } });

  const pdfOf = async (personId: string) => {
    const response = await call(
      token,
      "GET",
      `/reports/pdf?period=week&language=pt-BR&personId=${personId}`,
    );
    const document = await getDocumentProxy(new Uint8Array(await response.arrayBuffer()));
    return (await extractText(document, { mergePages: true })).text;
  };
  const herPdf = await pdfOf(mother.id);
  expect(herPdf).toContain("Mãe");
  expect(herPdf).toContain("Losartana");
  expect(herPdf).not.toContain("Omeprazol");
  const ownPdf = await pdfOf(self.id);
  expect(ownPdf).toContain("Omeprazol");
  expect(ownPdf).not.toContain("Mãe");
});

test("PPL-2: badges and chapters count only the account holder's doses", async () => {
  const { token, own, mother } = await household();
  await addMedicine(token, "Colírio", {
    personId: mother.id,
    schedules: [
      {
        id: crypto.randomUUID(),
        kind: "times",
        startsOn: today,
        times: Array.from({ length: 12 }, (_, index) => ({
          time: `${String(index + 8).padStart(2, "0")}:00`,
          amount: 1,
        })),
        every: 1,
        unit: "day",
      },
    ],
  });
  clock.now = "2026-12-04T23:00:00.000Z";
  const herDay = await readToday(token, `&personId=${mother.id}`);
  const doses = [...herDay.groups.flatMap((group) => group.doses), ...herDay.missed];
  expect(doses).toHaveLength(13);
  await json(
    await call(token, "POST", "/doses/take", {
      doses: doses.map(({ id, version }) => ({ id, version })),
    }),
  );

  const achievements = await json<Achievements>(await call(token, "GET", "/achievements"));
  expect(achievements.earned).toEqual([]);
  expect(achievements.progress.takenTotal.current).toBe(0);
  const profile = await json<RhythmProfile>(await call(token, "GET", "/rhythm/profile"));
  expect(profile).toMatchObject({ takenTotal: 0, chapters: [] });
  expect(await server.rowsIn("achievements")).toBe(0);
  expect(await server.rowsIn("rhythm_chapters")).toBe(0);

  const [dose] = await server.doseRows(own.id);
  expect(dose?.status).not.toBe("taken");
});

test("PPL-2: another person's missed doses don't touch the account holder's streak or chapter", async () => {
  const { token, own } = await household();
  await json(await call(token, "POST", `/medicines/${own.id}/archive`));
  const mine = await addMedicine(token, "Vitamina D", {
    schedules: [
      {
        id: crypto.randomUUID(),
        kind: "times",
        startsOn: today,
        times: Array.from({ length: 10 }, (_, index) => ({ time: `08:0${index}`, amount: 1 })),
        every: 1,
        unit: "day",
      },
    ],
  });
  for (let day = 4; day <= 8; day += 1) {
    clock.now = `2026-12-0${day}T11:10:00.000Z`;
    await server.runJob();
    const read = await json<Today>(await call(token, "GET", `/today?date=2026-12-0${day}`));
    const doses = [...read.groups.flatMap((group) => group.doses), ...read.missed].filter(
      ({ medicineId }) => medicineId === mine.id,
    );
    await json(
      await call(token, "POST", "/doses/take", {
        doses: doses.map(({ id, version }) => ({ id, version })),
      }),
    );
  }

  const { progress } = await json<Achievements>(await call(token, "GET", "/achievements"));
  expect(progress.takenTotal.current).toBe(50);
  expect(progress.onTimeStreak.current).toBe(5);
  const { chapters } = await json<RhythmProfile>(await call(token, "GET", "/rhythm/profile"));
  expect(chapters.map(({ milestone }) => milestone)).toEqual([50]);
  const facts = chapters[0]?.facts ?? [];
  expect(facts.map(({ kind }) => kind)).not.toContain("mostMissed");
  expect(facts).toContainEqual(expect.objectContaining({ kind: "longestStreak", streakDays: 5 }));
  expect(facts).toContainEqual(
    expect.objectContaining({ kind: "onTimeShare", onTimePercent: 100 }),
  );
});

test("PPL-2: a treatment keeps its last day when the medicine or its person moves to another time zone", async () => {
  const { token, hers, mother } = await household();
  const treatment = await addMedicine(token, "Amoxicilina", {
    courseEndsAt: "2026-12-06T03:00:00.000Z",
    schedules: [
      {
        id: crypto.randomUUID(),
        kind: "times",
        startsOn: today,
        times: [
          { time: "08:00", amount: 1 },
          { time: "20:00", amount: 1 },
        ],
        every: 1,
        unit: "day",
      },
    ],
  });
  const week = async () =>
    (await server.doseRows(treatment.id)).map(({ localDue }) => localDue).toSorted();
  const whole = ["2026-12-04T08:00", "2026-12-04T20:00", "2026-12-05T08:00", "2026-12-05T20:00"];
  expect(await week()).toEqual(whole);

  await json(
    await call(token, "PATCH", `/people/${mother.id}`, { timeZone: "America/Los_Angeles" }),
  );
  const moved = await json<Medicine>(
    await call(token, "PATCH", `/medicines/${treatment.id}`, {
      version: treatment.version,
      personId: mother.id,
    }),
  );
  expect(moved.courseEndsAt).toBe("2026-12-06T08:00:00.000Z");
  expect(await week()).toEqual(whole);

  await json(await call(token, "PATCH", `/people/${mother.id}`, { timeZone: "America/Sao_Paulo" }));
  const medicines = await json<Medicine[]>(await call(token, "GET", "/medicines"));
  const endOf = (medicineId: string) => medicines.find(({ id }) => id === medicineId)?.courseEndsAt;
  expect(endOf(treatment.id)).toBe("2026-12-06T03:00:00.000Z");
  expect(endOf(hers.id)).toBeNull();
  expect(await week()).toEqual(whole);
});

test("PPL-2: a second person neither switches low-stock alerts back on nor sends them again", async () => {
  const { token } = await household();
  await addMedicine(token, "Atenolol", { stock: 2 });
  const abroad = await json<Person[]>(await call(token, "GET", "/people"));
  await json(await call(token, "PATCH", `/people/${abroad[1]?.id}`, { timeZone: "Asia/Tokyo" }));
  await json(
    await call(token, "POST", "/devices", {
      id: crypto.randomUUID(),
      pushToken: "ExponentPushToken[ana]",
      platform: "ios",
      language: "en",
      criticalAlertsEnabled: false,
    } satisfies RegisterDevice),
  );
  const lowStock = async (instant: string) => {
    clock.now = instant;
    await server.runJob();
    return server.push.sent
      .splice(0)
      .filter((message) => message.kind === "alert" && message.data.kind === "low_stock").length;
  };
  expect(await lowStock("2026-12-04T13:05:00.000Z")).toBe(1);
  expect(await lowStock("2026-12-05T01:05:00.000Z")).toBe(0);
  await json(await call(token, "PATCH", "/reminders/preferences", { lowStockAlerts: false }));
  expect(await lowStock("2026-12-05T13:05:00.000Z")).toBe(0);
  expect(await lowStock("2026-12-06T01:05:00.000Z")).toBe(0);
});

test("PPL-2: the monthly summary is made once, from the account holder's doses", async () => {
  clock.now = "2026-11-10T10:00:00.000Z";
  const ana = await signUp();
  const schedule = (startsOn: string) => ({
    id: crypto.randomUUID(),
    kind: "times" as const,
    startsOn,
    times: [{ time: "08:00", amount: 1 }],
    every: 1,
    unit: "day" as const,
  });
  const own = await addMedicine(ana.token, "Omeprazol", { schedules: [schedule("2026-11-10")] });
  const mother = await addPerson(ana.token);
  await addMedicine(ana.token, "Losartana", {
    personId: mother.id,
    schedules: [schedule("2026-11-10")],
  });
  await json(
    await call(ana.token, "POST", "/devices", {
      id: crypto.randomUUID(),
      pushToken: "ExponentPushToken[ana]",
      platform: "ios",
      language: "pt-BR",
      criticalAlertsEnabled: false,
    } satisfies RegisterDevice),
  );
  for (let day = 10; day <= 30; day += 1) {
    const date = `2026-11-${day}`;
    clock.now = `${date}T11:05:00.000Z`;
    await server.runJob();
    const doses = (
      await json<History>(await call(ana.token, "GET", `/history?date=${date}`))
    ).doses.filter(({ medicineId }) => medicineId === own.id);
    await json(
      await call(ana.token, "POST", "/doses/take", {
        doses: doses.map(({ id, version }) => ({ id, version })),
      }),
    );
  }
  clock.now = "2026-12-01T12:00:00.000Z";
  await server.runJob();
  await server.runJob("2026-12-01T12:01:00.000Z");
  const announced = server.push.sent.filter(
    (message) => message.kind === "alert" && message.data.kind === "rhythm_month",
  );
  expect(announced).toHaveLength(1);
  expect(await server.rowsIn("rhythm_months")).toBe(1);
  const read = await json<RhythmMonth>(await call(ana.token, "GET", "/rhythm/months/2026-11"));
  expect(read).toMatchObject({ onTimePercent: 100 });
  expect(JSON.stringify(read)).not.toContain("Losartana");
});

test("PPL-2: nobody reaches another account's person", async () => {
  const { hers, mother, own, token } = await household();
  const bia = await signUp("bia@example.com");
  await addMedicine(bia.token, "Dipirona");
  const notFound = { error: "person_not_found" };
  for (const [method, path, body] of [
    ["PATCH", `/people/${mother.id}`, { name: "Alguém" }],
    ["DELETE", `/people/${mother.id}`, undefined],
    ["GET", `/today?date=${today}&personId=${mother.id}`, undefined],
    ["GET", `/history?date=${today}&personId=${mother.id}`, undefined],
    ["GET", `/reports?period=week&personId=${mother.id}`, undefined],
    ["GET", `/reports/pdf?period=week&language=en&personId=${mother.id}`, undefined],
    ["GET", `/rhythm?personId=${mother.id}`, undefined],
  ] as const) {
    expect(await json(await call(bia.token, method, path, body), 404)).toEqual(notFound);
  }
  const [biaMedicine] = await json<Medicine[]>(await call(bia.token, "GET", "/medicines"));
  expect(
    await json(
      await call(bia.token, "PATCH", `/medicines/${biaMedicine?.id}`, {
        version: 1,
        personId: mother.id,
      }),
      404,
    ),
  ).toEqual(notFound);
  expect(
    await json(await call(bia.token, "POST", "/people", { id: mother.id, name: "Mãe" }), 409),
  ).toEqual({ error: "id_taken" });
  const kept = await json<Medicine[]>(await call(token, "GET", "/medicines"));
  expect(kept.map(({ id }) => id).sort()).toEqual([hers.id, own.id].sort());
  expect(await json(await call(token, "GET", "/people"))).toMatchObject([
    { isSelf: true },
    { name: "Mãe" },
  ]);
});

test("PPL-2: moving a medicine to another person clears its alarms on the phones, so none rings for the person before", async () => {
  const { token, mother } = await household();
  const digoxina = await addMedicine(token, "Digoxina", { alert: "alarm" });
  await addMedicine(token, "Varfarina", { alert: "alarm" });
  await json(
    await call(token, "POST", "/devices", {
      id: crypto.randomUUID(),
      pushToken: "ExponentPushToken[ana]",
      platform: "ios",
      language: "en",
      criticalAlertsEnabled: false,
    } satisfies RegisterDevice),
  );
  const change = async (changes: object) => {
    const medicines = await json<Medicine[]>(await call(token, "GET", "/medicines"));
    const version = medicines.find(({ id }) => id === digoxina.id)?.version;
    await json(await call(token, "PATCH", `/medicines/${digoxina.id}`, { version, ...changes }));
    await server.flushBackground();
  };

  await change({ name: "Digoxina 0,25" });
  expect(server.push.sent).toEqual([]);
  await change({ personId: mother.id });
  const doseIds = (await server.doseRows(digoxina.id)).map(({ id }) => id);
  expect(server.push.sent).toMatchObject([
    { kind: "silent", data: { kind: "doses_resolved", doseIds } },
  ]);
});

test("PPL-2: deleting a person clears the alarms their medicines had on the phones, and only those", async () => {
  const { token, mother } = await household();
  const his = await addMedicine(token, "Insulina", { alert: "alarm" });
  const hers = await addMedicine(token, "Digoxina", { alert: "alarm", personId: mother.id });
  await json(
    await call(token, "POST", "/devices", {
      id: crypto.randomUUID(),
      pushToken: "ExponentPushToken[ana]",
      platform: "ios",
      language: "en",
      criticalAlertsEnabled: false,
    } satisfies RegisterDevice),
  );
  const ahead = (await server.doseRows(hers.id)).map(({ id }) => id);
  const kept = await server.doseRows(his.id);
  expect((await call(token, "DELETE", `/people/${mother.id}`)).status).toBe(204);
  await server.flushBackground();
  expect(server.push.sent).toMatchObject([
    { kind: "silent", data: { kind: "doses_resolved", doseIds: ahead } },
  ]);
  expect(await server.doseRows(his.id)).toEqual(kept);
  expect(await server.doseRows(hers.id)).toEqual([]);
  expect(await server.stockRecord(hers.id)).toEqual([]);
  expect(await server.scheduleRevisions(hers.id)).toEqual([]);
});

test("PPL-2: a lapsed plan keeps reading everyone and refuses to add or change a person", async () => {
  const { token, accountId, mother } = await household();
  server.store.subscribeEveryone = false;
  await server.forgetSubscription(accountId);
  const refused = { error: "subscription_required" };
  expect(
    await json(await call(token, "POST", "/people", { id: crypto.randomUUID(), name: "Pai" }), 402),
  ).toEqual(refused);
  expect(
    await json(await call(token, "PATCH", `/people/${mother.id}`, { name: "Mamãe" }), 402),
  ).toEqual(refused);
  expect(await json(await call(token, "GET", "/people"))).toHaveLength(2);
  expect(medicinesIn(await readToday(token, `&personId=${mother.id}`))).toHaveLength(1);
});
