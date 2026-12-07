import {
  timeZoneHeader,
  type CreateMedicine,
  type DoseChanges,
  type History,
  type Medicine,
  type Report,
  type ReportOutcomes,
  type ScheduleInput,
} from "@capshug/contracts";
import { tokenSessionHeader } from "@quintal/auth/contracts";
import { getDocumentProxy } from "unpdf";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createTestApp, testOrigin } from "../../../testing.ts";

const today = "2026-12-04";
const evening = "2026-12-04T22:00:00.000Z";
const clock = { now: evening };
const server = await createTestApp({ now: () => clock.now });
afterAll(() => server.dispose());

async function signUp(email: string) {
  const response = await server.fetch(`${testOrigin}/api/auth/sign-up/email`, {
    method: "POST",
    headers: { "content-type": "application/json", [tokenSessionHeader]: "true" },
    body: JSON.stringify({ email, password: "correct horse battery", name: "" }),
  });
  expect(response.status).toBe(200);
  return response.headers.get("set-auth-token") ?? "";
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

function daily(times: string[], startsOn: string): ScheduleInput {
  return {
    id: crypto.randomUUID(),
    kind: "times",
    startsOn,
    times: times.map((time) => ({ time, amount: 1 })),
    every: 1,
    unit: "day",
  };
}

async function create(
  token: string,
  at: string,
  medicine: Omit<CreateMedicine, "id" | "form"> & Partial<Pick<CreateMedicine, "form">>,
) {
  clock.now = at;
  const made = await json<Medicine>(
    await call(token, "POST", "/medicines", {
      id: crypto.randomUUID(),
      form: "pill",
      ...medicine,
    } satisfies CreateMedicine),
    201,
  );
  clock.now = evening;
  return made;
}

async function doseAt(token: string, medicineId: string, localDue: string) {
  const day = await json<History>(
    await call(token, "GET", `/history?date=${localDue.slice(0, 10)}`),
  );
  const dose = day.doses.find(
    (found) => found.medicineId === medicineId && found.localDue === localDue,
  );
  if (!dose) throw new Error(`No dose of ${medicineId} at ${localDue}`);
  return dose;
}

async function settle(
  token: string,
  medicineId: string,
  localDue: string,
  outcome: { status: "skipped" } | { status: "taken"; at: string },
) {
  const dose = await doseAt(token, medicineId, localDue);
  const edit =
    outcome.status === "taken"
      ? { version: dose.version, status: "taken", takenAt: `${outcome.at}:00-03:00` }
      : { version: dose.version, status: "skipped" };
  await json<DoseChanges>(await call(token, "PATCH", `/doses/${dose.id}`, edit));
}

async function refill(
  token: string,
  medicineId: string,
  occurredAt: string,
  price?: [number, string],
) {
  await json<Medicine>(
    await call(token, "POST", `/medicines/${medicineId}/stock`, {
      id: crypto.randomUUID(),
      kind: "refill",
      quantity: 30,
      occurredAt,
      ...(price ? { priceCents: price[0], currency: price[1] } : {}),
    }),
  );
}

function report(token: string, query: string) {
  return call(token, "GET", `/reports?${query}`);
}

function outcomes(
  onTime: number,
  late: number,
  missed: number,
  skipped: number,
  asNeeded = 0,
): ReportOutcomes {
  const total = onTime + late + missed + skipped;
  return {
    onTime,
    late,
    missed,
    skipped,
    asNeeded,
    total,
    onTimePercent: total === 0 ? null : Math.round((onTime / total) * 100),
  };
}

async function pdfLines(response: Response) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
  const document = await getDocumentProxy(bytes);
  const lines: string[] = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    const page = await document.getPage(number);
    const rows = new Map<number, { x: number; text: string }[]>();
    for (const item of (await page.getTextContent()).items) {
      if (!("str" in item) || item.str.trim() === "") continue;
      const [, , , , x = 0, y = 0] = item.transform as number[];
      const row = Math.round(y);
      rows.set(row, [...(rows.get(row) ?? []), { x, text: item.str }]);
    }
    for (const [, cells] of [...rows.entries()].sort(([a], [b]) => b - a)) {
      lines.push(
        cells
          .sort((a, b) => a.x - b.x)
          .map(({ text }) => text)
          .join(" | "),
      );
    }
  }
  return lines;
}

describe("a seeded account", () => {
  let ana = "";
  let bia = "";
  const ids = { losartana: "", dipirona: "", vitamina: "", sinvastatina: "", paracetamol: "" };

  beforeAll(async () => {
    await server.reset();
    ana = await signUp("ana@example.com");
    bia = await signUp("bia@example.com");
    const sinvastatina = await create(ana, "2026-02-10T10:00:00.000Z", {
      name: "Sinvastatina",
      schedules: [daily(["22:00"], "2026-02-10")],
    });
    const vitamina = await create(ana, "2026-09-10T10:00:00.000Z", {
      name: "Vitamina D",
      schedules: [daily(["08:00"], "2026-09-10")],
    });
    const losartana = await create(ana, "2026-11-28T10:00:00.000Z", {
      name: "Losartana Potássica",
      strength: "50 mg",
      stock: 100,
      schedules: [daily(["08:00", "20:00"], "2026-11-28")],
    });
    const dipirona = await create(ana, "2026-11-28T10:00:00.000Z", {
      name: "Dipirona",
      strength: "500 mg",
      schedules: [daily(["09:00"], "2026-11-28")],
    });
    const paracetamol = await create(ana, "2026-11-28T10:00:00.000Z", {
      name: "Paracetamol",
      schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-11-28" }],
    });
    Object.assign(ids, {
      losartana: losartana.id,
      dipirona: dipirona.id,
      vitamina: vitamina.id,
      sinvastatina: sinvastatina.id,
      paracetamol: paracetamol.id,
    });
    const taken = (at: string) => ({ status: "taken" as const, at });
    await settle(ana, losartana.id, "2026-11-28T08:00", taken("2026-11-28T08:10"));
    await settle(ana, losartana.id, "2026-11-28T20:00", taken("2026-11-28T20:45"));
    await settle(ana, losartana.id, "2026-11-29T08:00", taken("2026-11-29T08:00"));
    await settle(ana, losartana.id, "2026-11-29T20:00", { status: "skipped" });
    await settle(ana, losartana.id, "2026-11-30T08:00", taken("2026-11-30T07:20"));
    await settle(ana, losartana.id, "2026-12-01T08:00", taken("2026-12-01T08:05"));
    await settle(ana, losartana.id, "2026-12-01T20:00", taken("2026-12-01T20:30"));
    await settle(ana, dipirona.id, "2026-11-28T09:00", taken("2026-11-28T09:00"));
    await settle(ana, dipirona.id, "2026-12-01T09:00", taken("2026-12-01T11:00"));
    await settle(ana, vitamina.id, "2026-09-10T08:00", taken("2026-09-10T08:15"));
    await settle(ana, sinvastatina.id, "2026-02-10T22:00", taken("2026-02-10T23:30"));
    await json<DoseChanges>(
      await call(ana, "POST", `/medicines/${paracetamol.id}/doses`, {
        id: crypto.randomUUID(),
        amount: 1,
        takenAt: "2026-12-02T15:00:00-03:00",
      }),
      201,
    );
    await refill(ana, losartana.id, "2026-11-30T12:00:00-03:00", [2000, "BRL"]);
    await refill(ana, losartana.id, "2026-12-02T12:00:00-03:00", [3000, "BRL"]);
    await refill(ana, losartana.id, "2026-12-03T12:00:00-03:00");
    await refill(ana, dipirona.id, "2026-12-01T12:00:00-03:00", [1000, "USD"]);
    await refill(ana, vitamina.id, "2026-09-11T12:00:00-03:00", [1500, "BRL"]);
    await json<Medicine>(await call(ana, "POST", `/medicines/${dipirona.id}/archive`));
    await json<Medicine>(await call(ana, "POST", `/medicines/${sinvastatina.id}/archive`));
  });

  test("REP-1: each period counts its settled doses, archived medicines included", async () => {
    const counted = async (period: string) => {
      const body = await json<Report>(await report(ana, `period=${period}`));
      return [body.fromDate, body.toDate, body.outcomes];
    };
    expect(await counted("week")).toEqual(["2026-11-28", today, outcomes(6, 2, 3, 1, 1)]);
    expect(await counted("month")).toEqual(["2026-11-05", today, outcomes(6, 2, 3, 1, 1)]);
    expect(await counted("six_months")).toEqual(["2026-06-06", today, outcomes(7, 2, 6, 1, 1)]);
    expect(await counted("year")).toEqual(["2026-01-01", today, outcomes(7, 3, 9, 1, 1)]);
  });

  test("REP-4 and HIS-5: each medicine has its own counts and schedules, by name", async () => {
    const week = await json<Report>(await report(ana, "period=week"));
    expect(week).toMatchObject({ period: "week", medicineId: null, timeZone: "America/Sao_Paulo" });
    expect(
      week.byMedicine.map(({ name, archived, onTime, late, missed, skipped, onTimePercent }) => [
        name,
        archived,
        [onTime, late, missed, skipped],
        onTimePercent,
      ]),
    ).toEqual([
      ["Dipirona", true, [1, 1, 2, 0], 25],
      ["Losartana Potássica", false, [5, 1, 1, 1], 63],
      ["Paracetamol", false, [0, 0, 0, 0], null],
      ["Vitamina D", false, [0, 0, 0, 0], null],
    ]);
    expect(week.byMedicine[1]).toMatchObject({
      medicineId: ids.losartana,
      strength: "50 mg",
      form: "pill",
      unit: "count",
      schedules: [{ kind: "times", times: [{ time: "08:00" }, { time: "20:00" }] }],
    });
    expect(week.byMedicine[2]).toMatchObject({ asNeeded: 1, total: 0 });
    const year = await json<Report>(await report(ana, "period=year"));
    expect(year.byMedicine.map(({ name }) => name)).toEqual([
      "Dipirona",
      "Losartana Potássica",
      "Paracetamol",
      "Sinvastatina",
      "Vitamina D",
    ]);
  });

  test("REP-5: a day per bucket for a week or month, a week for six months, a month for a year", async () => {
    const timeline = async (period: string) =>
      (await json<Report>(await report(ana, `period=${period}`))).timeline;
    const week = await timeline("week");
    expect(week.map(({ startDate, endDate }) => [startDate, endDate])).toEqual(
      ["28", "29", "30"]
        .map((day) => `2026-11-${day}`)
        .concat(["01", "02", "03", "04"].map((day) => `2026-12-${day}`))
        .map((date) => [date, date]),
    );
    expect(
      week.slice(0, 5).map(({ onTime, late, missed, skipped }) => [onTime, late, missed, skipped]),
    ).toEqual([
      [2, 1, 0, 0],
      [1, 0, 1, 1],
      [1, 0, 2, 0],
      [2, 1, 0, 0],
      [0, 0, 0, 0],
    ]);
    expect(week[4]).toMatchObject({ startDate: "2026-12-02", asNeeded: 1 });
    const month = await timeline("month");
    expect(month).toHaveLength(30);
    expect(month.every(({ startDate, endDate }) => startDate === endDate)).toBe(true);
    expect([month[0]?.startDate, month.at(-1)?.endDate]).toEqual(["2026-11-05", today]);
    const sixMonths = await timeline("six_months");
    expect(sixMonths).toHaveLength(26);
    expect(sixMonths[0]).toMatchObject({ startDate: "2026-06-06", endDate: "2026-06-12" });
    expect(sixMonths.at(-1)).toMatchObject({ startDate: "2026-11-28", endDate: today });
    expect(sixMonths.find(({ startDate }) => startDate === "2026-09-05")).toMatchObject({
      endDate: "2026-09-11",
      onTime: 1,
      missed: 1,
    });
    expect(sixMonths.find(({ startDate }) => startDate === "2026-09-12")).toMatchObject({
      onTime: 0,
      missed: 2,
    });
    const year = await timeline("year");
    expect(year.map(({ startDate, endDate }) => `${startDate}/${endDate}`)).toEqual([
      "2026-01-01/2026-01-31",
      "2026-02-01/2026-02-28",
      "2026-03-01/2026-03-31",
      "2026-04-01/2026-04-30",
      "2026-05-01/2026-05-31",
      "2026-06-01/2026-06-30",
      "2026-07-01/2026-07-31",
      "2026-08-01/2026-08-31",
      "2026-09-01/2026-09-30",
      "2026-10-01/2026-10-31",
      "2026-11-01/2026-11-30",
      "2026-12-01/2026-12-04",
    ]);
    expect(year[1]).toMatchObject({ late: 1, missed: 3 });
    const sum = (key: "onTime" | "late" | "missed" | "skipped") =>
      year.reduce((total, bucket) => total + bucket[key], 0);
    expect([sum("onTime"), sum("late"), sum("missed"), sum("skipped")]).toEqual([7, 3, 9, 1]);
  });

  test("REP-6: priced refills total per currency, never added across currencies", async () => {
    const month = await json<Report>(await report(ana, "period=month"));
    expect(
      month.spending.map(({ currency, totalCents, byMedicine }) => [
        currency,
        totalCents,
        byMedicine,
      ]),
    ).toEqual([
      ["BRL", 5000, [{ medicineId: ids.losartana, totalCents: 5000 }]],
      ["USD", 1000, [{ medicineId: ids.dipirona, totalCents: 1000 }]],
    ]);
    const brl = month.spending[0]?.timeline ?? [];
    expect(brl).toHaveLength(30);
    expect(brl.filter(({ totalCents }) => totalCents > 0)).toEqual([
      { startDate: "2026-11-30", endDate: "2026-11-30", totalCents: 2000 },
      { startDate: "2026-12-02", endDate: "2026-12-02", totalCents: 3000 },
    ]);
    const sixMonths = await json<Report>(await report(ana, "period=six_months"));
    expect(sixMonths.spending.map(({ currency, totalCents }) => [currency, totalCents])).toEqual([
      ["BRL", 6500],
      ["USD", 1000],
    ]);
  });

  test("REP-2 and MPG-3: one medicine narrows the counts, streak and spending", async () => {
    const all = await json<Report>(await report(ana, "period=month"));
    expect(all.streakDays).toBe(0);
    const losartana = await json<Report>(
      await report(ana, `period=month&medicineId=${ids.losartana}`),
    );
    expect(losartana).toMatchObject({
      medicineId: ids.losartana,
      outcomes: outcomes(5, 1, 1, 1),
      streakDays: 1,
      spending: [{ currency: "BRL", totalCents: 5000 }],
    });
    expect(losartana.byMedicine.map(({ medicineId }) => medicineId)).toEqual([ids.losartana]);
    expect(losartana.timeline.reduce((total, { onTime }) => total + onTime, 0)).toBe(5);
    const archived = await json<Report>(
      await report(ana, `period=week&medicineId=${ids.sinvastatina}`),
    );
    expect(archived).toMatchObject({ outcomes: outcomes(0, 0, 0, 0), spending: [] });
    expect(archived.byMedicine).toMatchObject([{ name: "Sinvastatina", archived: true }]);
  });

  test("refuses another account's medicine, a signed-out caller and a period it doesn't know", async () => {
    expect(await json(await report(bia, `period=month&medicineId=${ids.losartana}`), 404)).toEqual({
      error: "medicine_not_found",
    });
    expect(
      await json(
        await call(bia, "GET", `/reports/pdf?period=month&language=en&medicineId=${ids.losartana}`),
        404,
      ),
    ).toEqual({ error: "medicine_not_found" });
    const signedOut = await server.fetch(`${testOrigin}/api/reports?period=month`);
    expect(await json(signedOut, 401)).toEqual({ error: "not_signed_in" });
    expect(await json(await report(ana, "period=decade"), 400)).toEqual({ error: "invalid_input" });
    expect(
      await json(await call(ana, "GET", "/reports/pdf?period=month&language=fr"), 400),
    ).toEqual({
      error: "invalid_input",
    });
  });

  test("HIS-5: the doctor's PDF for a month matches the doses, in English", async () => {
    const response = await call(ana, "GET", "/reports/pdf?period=month&language=en");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="capshug-report-2026-11-05-2026-12-04.pdf"',
    );
    const lines = await pdfLines(response);
    expect(lines).toEqual(
      expect.arrayContaining([
        "Medicine report",
        "Last 30 days: Nov 5, 2026 to Dec 4, 2026",
        "Taken on time: 50% (6 of 12 doses)",
        "On time 6 · Late 2 · Missed 3 · Skipped 1 · Taken as needed 1",
        "Dipirona 500 mg | 1 | 1 | 2 | 0 | 25%",
        "Every day at 09:00 (1 pill)",
        "Archived",
        "Losartana Potássica 50 mg | 5 | 1 | 1 | 1 | 63%",
        "Every day at 08:00 (1 pill) and 20:00 (1 pill)",
        "Paracetamol | 0 | 0 | 0 | 0 | –",
        "As needed",
        "Taken as needed: 1 time",
        "Vitamina D | 0 | 0 | 0 | 0 | –",
        "Page 1 of 1",
      ]),
    );
  });

  test("HIS-5: the same month in Brazilian Portuguese keeps every accent", async () => {
    const response = await call(ana, "GET", "/reports/pdf?period=month&language=pt-BR");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="capshug-relatorio-2026-11-05-2026-12-04.pdf"',
    );
    const lines = await pdfLines(response);
    expect(lines).toEqual(
      expect.arrayContaining([
        "Relatório de medicamentos",
        "Últimos 30 dias: de 05/11/2026 a 04/12/2026",
        "Tomadas no horário: 50% (6 de 12 doses)",
        "No horário 6 · Com atraso 2 · Não tomadas 3 · Puladas 1 · Quando precisou 1",
        "Losartana Potássica 50 mg | 5 | 1 | 1 | 1 | 63%",
        "Todos os dias às 08:00 (1 comprimido) e 20:00 (1 comprimido)",
        "Dipirona 500 mg | 1 | 1 | 2 | 0 | 25%",
        "Arquivado",
        "Quando precisar",
        "Tomado quando precisou: 1 vez",
        "Página 1 de 1",
      ]),
    );
    expect(lines.some((line) => line.includes("Não tomadas"))).toBe(true);
  });

  test("HIS-5: a cream used when needed reads as used, not taken, in both languages", async () => {
    const cia = await signUp("cia@example.com");
    const cream = await json<Medicine>(
      await call(cia, "POST", "/medicines", {
        id: crypto.randomUUID(),
        name: "Hidratante",
        form: "cream",
        unit: "g",
        schedules: [{ id: crypto.randomUUID(), kind: "as_needed", startsOn: "2026-11-28" }],
      } satisfies CreateMedicine),
      201,
    );
    await json<DoseChanges>(
      await call(cia, "POST", `/medicines/${cream.id}/doses`, {
        id: crypto.randomUUID(),
        amount: 2,
        takenAt: "2026-12-02T15:00:00-03:00",
      }),
      201,
    );
    const english = await pdfLines(await call(cia, "GET", "/reports/pdf?period=month&language=en"));
    expect(english).toContain("Used as needed: 1 time");
    expect(english.join("\n")).toMatch(/Used as needed 1$/m);
    expect(english.join("\n")).not.toMatch(/Taken as needed: 1 time/);
    const portuguese = await pdfLines(
      await call(cia, "GET", "/reports/pdf?period=month&language=pt-BR"),
    );
    expect(portuguese).toContain("Usado quando precisou: 1 vez");
  });

  test("HIS-5: a PDF of only a scheduled cream says used on time and not used", async () => {
    const cid = await signUp("cid@example.com");
    const cream = await create(cid, "2026-12-02T07:00:00-03:00", {
      name: "Hidratante",
      form: "cream",
      unit: "g",
      schedules: [daily(["08:00"], "2026-12-02")],
    });
    await settle(cid, cream.id, "2026-12-02T08:00", { status: "taken", at: "2026-12-02T08:00" });
    const english = (
      await pdfLines(await call(cid, "GET", "/reports/pdf?period=month&language=en"))
    ).join("\n");
    expect(english).toMatch(/^Used on time: \d+%/m);
    expect(english).not.toMatch(/Taken on time/);
    const portuguese = (
      await pdfLines(await call(cid, "GET", "/reports/pdf?period=month&language=pt-BR"))
    ).join("\n");
    expect(portuguese).toMatch(/^Usadas no horário: \d+%/m);
    expect(portuguese).toMatch(/Não usadas/);
    expect(portuguese).not.toMatch(/tomadas/i);
  });

  test("HIS-5: a PDF for one medicine lists only it", async () => {
    const lines = await pdfLines(
      await call(ana, "GET", `/reports/pdf?period=week&language=en&medicineId=${ids.losartana}`),
    );
    expect(lines).toEqual(
      expect.arrayContaining([
        "Taken on time: 63% (5 of 8 doses)",
        "Losartana Potássica 50 mg | 5 | 1 | 1 | 1 | 63%",
      ]),
    );
    expect(lines.some((line) => line.startsWith("Dipirona"))).toBe(false);
  });
});

test("MPG-3: the streak counts back past the period's start", async () => {
  await server.reset();
  const cai = await signUp("cai@example.com");
  const made = await create(cai, "2026-11-25T10:00:00.000Z", {
    name: "Losartana",
    schedules: [daily(["08:00"], "2026-11-25")],
  });
  for (const at of ["2026-11-28T10:00:00.000Z", "2026-12-01T10:00:00.000Z"]) {
    clock.now = at;
    expect((await call(cai, "GET", `/today?date=${at.slice(0, 10)}`)).status).toBe(200);
  }
  clock.now = evening;
  for (let day = 25; day <= 34; day += 1) {
    const date = new Date(Date.UTC(2026, 10, day)).toISOString().slice(0, 10);
    if (date === "2026-11-26") continue;
    await settle(cai, made.id, `${date}T08:00`, { status: "taken", at: `${date}T08:05` });
  }
  const week = await json<Report>(await report(cai, "period=week"));
  expect(week.fromDate).toBe("2026-11-28");
  expect(week.outcomes).toEqual(outcomes(7, 0, 0, 0));
  expect(week.streakDays).toBe(8);
});

test("an account with no medicines gets an empty report and a PDF that says so", async () => {
  await server.reset();
  const dan = await signUp("dan@example.com");
  const body = await json<Report>(await report(dan, "period=week"));
  expect(body).toMatchObject({
    timeZone: null,
    toDate: today,
    outcomes: outcomes(0, 0, 0, 0),
    streakDays: 0,
    byMedicine: [],
    spending: [],
  });
  expect(body.timeline).toHaveLength(7);
  const lines = await pdfLines(await call(dan, "GET", "/reports/pdf?period=week&language=en"));
  expect(lines).toEqual(
    expect.arrayContaining([
      "No scheduled doses to count in this period yet.",
      "No medicines in this period.",
    ]),
  );
});
