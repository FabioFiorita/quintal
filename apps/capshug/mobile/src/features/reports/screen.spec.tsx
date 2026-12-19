import type { LocalCapshugClient } from "@capshug/client/local";
import type { CreateMedicine } from "@capshug/contracts";
import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import ReportsRoute from "../../app/(tabs)/(reports)/reports.tsx";
import { useTestScreen } from "../../testing/screen.tsx";

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

function on(month: 11 | 12, day: number, hours: number, minutes = 0) {
  return new Date(2026, month - 1, day, hours, minutes);
}

function price(locale: string, cents: number, currency = "BRL") {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

function daily(client: LocalCapshugClient, time: string, startsOn: string) {
  return {
    id: client.newId(),
    kind: "times" as const,
    startsOn,
    times: [{ time, amount: 1 }],
    every: 1,
    unit: "day" as const,
  };
}

async function medicine(client: LocalCapshugClient, input: Omit<CreateMedicine, "id" | "form">) {
  return client.createMedicine({ id: client.newId(), form: "pill", stock: 60, ...input });
}

function localDay(instant: Date) {
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`;
}

async function take(client: LocalCapshugClient, medicineId: string, taken: Date) {
  const { doses } = await client.history(localDay(taken));
  const dose = doses.find((found) => found.medicineId === medicineId);
  await client.editDose(dose!.id, {
    version: dose!.version,
    status: "taken",
    takenAt: taken.toISOString(),
  });
}

async function seededDoses(client: LocalCapshugClient) {
  vi.setSystemTime(on(11, 26, 7));
  const losartana = await medicine(client, {
    name: "Losartana",
    schedules: [daily(client, "08:00", "2026-11-26")],
  });
  const dipirona = await medicine(client, {
    name: "Dipirona",
    schedules: [daily(client, "09:00", "2026-11-29")],
  });
  for (let day = on(11, 26, 7); day <= on(12, 4, 7); day = new Date(day.getTime() + 86_400_000)) {
    vi.setSystemTime(day);
    await client.day(localDay(day));
  }
  vi.setSystemTime(on(12, 4, 10));
  for (const day of [26, 27, 28, 29]) await take(client, losartana.id, on(11, day, 8, 5));
  await take(client, losartana.id, on(12, 1, 9));
  for (const day of [2, 3, 4]) await take(client, losartana.id, on(12, day, 8));
  for (const day of [29, 30]) await take(client, dipirona.id, on(11, day, 9, 10));
  await take(client, dipirona.id, on(12, 1, 10));
  for (const day of [2, 3, 4]) await take(client, dipirona.id, on(12, day, 9));
  for (const [medicineId, cents, currency, day] of [
    [losartana.id, 2000, "BRL", 30],
    [losartana.id, 3000, "BRL", 2],
    [dipirona.id, 1000, "USD", 3],
  ] as const) {
    await client.recordStock(medicineId, {
      id: client.newId(),
      kind: "refill",
      quantity: 30,
      priceCents: cents,
      currency,
      occurredAt: on(day === 30 ? 11 : 12, day, 12).toISOString(),
    });
  }
}

const button = (name: string) => page.getByRole("button", { name, exact: true });
const chart = (name: string) => page.getByRole("img", { name, exact: true });
const total = (name: string) => page.getByRole("heading", { name, exact: true });
const columns = () =>
  page
    .getByRole("img")
    .elements()
    .filter((element) =>
      /^(?:\w{3} \d+|\d+ de \w+\.?)(?: to [^:]+)?: \d+ /.test(element.ariaLabel ?? ""),
    );

type Show = ReturnType<typeof useTestScreen>["show"];

function openReports(show: Show, options: Parameters<Show>[1] = {}) {
  return show(<ReportsRoute />, {
    timeZone: () => timeZone,
    before: seededDoses,
    ...options,
  });
}

async function openReport(show: Show, options: Parameters<Show>[1] = {}) {
  const shown = await openReports(show, options);
  await button(options.locale === "pt-BR" ? "Relatório" : "Report").click();
  return shown;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(on(12, 4, 10));
});

afterEach(() => {
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe("Capshug's Reports tab", () => {
  const { show } = useTestScreen();

  test("REP-7: Your rhythm opens without filters and only Report shows the filtered charts", async () => {
    await openReports(show);
    await expect.element(page.getByRole("heading", { name: "This month" })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Achievements" })).toBeVisible();
    await expect.element(button("Week")).not.toBeInTheDocument();
    await expect.element(button("Medicine, All medicines")).not.toBeInTheDocument();
    await expect.element(button("Share report")).not.toBeInTheDocument();
    await button("Report").click();
    await expect.element(button("Share report")).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "This month" })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole("heading", { name: "Achievements" }))
      .not.toBeInTheDocument();
  });

  test("REP-3, REP-4, REP-5 and REP-6: the seeded week shows its doses, each medicine, each day and the spending", async () => {
    await openReport(show);
    await expect
      .element(chart("10 on time, 2 late, 1 missed, 0 skipped. 77% on time"))
      .toBeVisible();
    await expect.element(page.getByText("77%", { exact: true })).toBeVisible();
    await expect
      .element(chart("Dipirona: 5 on time, 1 late, 0 missed, 0 skipped"))
      .toBeInTheDocument();
    await expect
      .element(chart("Losartana: 5 on time, 1 late, 1 missed, 0 skipped"))
      .toBeInTheDocument();
    await expect.element(page.getByText("6 doses", { exact: true })).toBeVisible();
    await expect.element(page.getByText("83% on time", { exact: true })).toBeVisible();
    await expect.element(page.getByText("7 doses", { exact: true })).toBeVisible();
    await expect.element(page.getByText("71% on time", { exact: true })).toBeVisible();
    await expect
      .element(chart("Nov 28: 1 on time, 0 late, 0 missed, 0 skipped"))
      .toBeInTheDocument();
    await expect
      .element(chart("Dec 1: 0 on time, 2 late, 0 missed, 0 skipped"))
      .toBeInTheDocument();
    expect(columns()).toHaveLength(7);
    expect(page.getByText("Nov 28", { exact: true }).elements()).toHaveLength(3);
    expect(page.getByText("Dec 4", { exact: true }).elements()).toHaveLength(3);
    await expect.element(total(price("en", 5000))).toBeVisible();
    await expect.element(chart(`Losartana: ${price("en", 5000)}`)).toBeInTheDocument();
    await expect.element(total(price("en", 1000, "USD"))).toBeVisible();
    await expect.element(chart(`Dec 2: ${price("en", 3000)}`)).toBeInTheDocument();
  });

  test("REP-1: each period counts its own doses, by day, by week or by month", async () => {
    await openReport(show);
    await expect
      .element(chart("10 on time, 2 late, 1 missed, 0 skipped. 77% on time"))
      .toBeVisible();
    await button("Month").click();
    await expect
      .element(chart("12 on time, 2 late, 1 missed, 0 skipped. 80% on time"))
      .toBeVisible();
    expect(columns()).toHaveLength(30);
    await button("6 months").click();
    await expect
      .element(chart("Nov 21 to Nov 27: 2 on time, 0 late, 0 missed, 0 skipped"))
      .toBeInTheDocument();
    expect(columns()).toHaveLength(26);
    expect(page.getByText("Dec 4", { exact: true }).elements()).toHaveLength(3);
    await button("Year").click();
    await expect
      .element(chart("November 2026: 6 on time, 0 late, 1 missed, 0 skipped"))
      .toBeInTheDocument();
    await expect
      .element(chart("12 on time, 2 late, 1 missed, 0 skipped. 80% on time"))
      .toBeVisible();
  });

  test("REP-2: choosing Losartana narrows every chart to it", async () => {
    await openReport(show);
    await button("Medicine, All medicines").click();
    await button("Losartana").click();
    await expect
      .element(chart("5 on time, 1 late, 1 missed, 0 skipped. 71% on time"))
      .toBeVisible();
    await expect.element(button("Medicine, Losartana")).toBeVisible();
    await expect
      .element(chart("Losartana: 5 on time, 1 late, 1 missed, 0 skipped"))
      .toBeInTheDocument();
    await expect
      .element(chart("Dipirona: 5 on time, 1 late, 0 missed, 0 skipped"))
      .not.toBeInTheDocument();
    await expect
      .element(chart("Dec 2: 1 on time, 0 late, 0 missed, 0 skipped"))
      .toBeInTheDocument();
    await expect.element(total(price("en", 5000))).toBeVisible();
    await expect.element(total(price("en", 1000, "USD"))).not.toBeInTheDocument();
  });

  test("returning to Report keeps both filters for the charts and shared PDF", async () => {
    const { shared, analytics } = await openReport(show);
    await button("Month").click();
    await button("Medicine, All medicines").click();
    await button("Losartana").click();
    await button("Your rhythm").click();
    await expect.element(page.getByLabelText("Doses logged: 14", { exact: true })).toBeVisible();
    await button("Report").click();
    await expect.element(button("Medicine, Losartana")).toBeVisible();
    await expect
      .element(chart("7 on time, 1 late, 1 missed, 0 skipped. 78% on time"))
      .toBeVisible();
    await button("Share report").click();
    await expect.poll(analytics.read).toContainEqual({
      event: "report_shared",
      properties: { period: "month", narrowed: true },
    });
    const text = new TextDecoder("latin1").decode(shared()[0]!.bytes);
    expect(text).toContain("Losartana");
    expect(text).not.toContain("Dipirona");
  });

  test("HIS-5: Share report hands the doctor's PDF to the share sheet", async () => {
    const { shared, analytics } = await openReport(show);
    await button("Share report").click();
    await expect
      .poll(() => shared().map(({ name, type }) => [name, type]))
      .toEqual([["capshug-report.pdf", "application/pdf"]]);
    const text = new TextDecoder("latin1").decode(shared()[0]!.bytes);
    expect(text.startsWith("%PDF-")).toBe(true);
    await expect.poll(analytics.read).toContainEqual({
      event: "report_shared",
      properties: { period: "week", narrowed: false },
    });
  });

  test("HIS-5 and REP-3 in Portuguese: the report reads in Portuguese and shares the Portuguese PDF", async () => {
    const { shared } = await openReport(show, { locale: "pt-BR" });
    await expect
      .element(
        chart("10 no horário, 2 com atraso, 1 dose não tomada, 0 doses puladas. 77% no horário"),
      )
      .toBeVisible();
    await expect.element(page.getByText("Não tomadas", { exact: true })).toBeVisible();
    await expect.element(total(price("pt-BR", 5000))).toBeVisible();
    await button("Compartilhar relatório").click();
    await expect.poll(() => shared().map(({ name }) => name)).toEqual(["capshug-relatorio.pdf"]);
    const text = new TextDecoder("latin1").decode(shared()[0]!.bytes);
    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text).toContain("(Por medicamento)");
  });

  test("in Portuguese, a report of only a cream reads usadas, not tomadas", async () => {
    await openReport(show, {
      locale: "pt-BR",
      timeZone: () => timeZone,
      before: async (client) => {
        vi.setSystemTime(on(12, 1, 7));
        const cream = await client.createMedicine({
          id: client.newId(),
          name: "Hidratante",
          form: "cream",
          unit: "g",
          stock: 50,
          schedules: [daily(client, "08:00", "2026-12-01")],
        });
        for (const day of [1, 2, 3, 4]) {
          vi.setSystemTime(on(12, day, 7));
          await client.day(localDay(on(12, day, 7)));
        }
        vi.setSystemTime(on(12, 4, 10));
        await take(client, cream.id, on(12, 2, 8));
      },
    });
    await expect.element(page.getByText("Não usadas", { exact: true })).toBeVisible();
    await expect
      .element(
        chart("1 no horário, 0 com atraso, 2 doses não usadas, 0 doses puladas. 33% no horário"),
      )
      .toBeVisible();
    await expect
      .element(chart("Hidratante: 1 no horário, 0 com atraso, 2 doses não usadas, 0 doses puladas"))
      .toBeInTheDocument();
    expect(page.getByText("Não tomadas", { exact: true }).elements()).toHaveLength(0);
  });

  test("a report that can't be made, or made offline, says so and shares nothing", async () => {
    const { client, shared } = await openReport(show);
    client.failNext("reportPdf", new Error("connection reset"));
    await button("Share report").click();
    await expect.element(page.getByText("The report couldn't be made. Try again.")).toBeVisible();
    onlineManager.setOnline(false);
    await button("Share report").click();
    await expect
      .element(page.getByText("You're offline. Sharing the report needs a connection."))
      .toBeVisible();
    expect(shared()).toEqual([]);
  });

  test("without doses, Your rhythm shows badge progress and Report keeps the period picker", async () => {
    await show(<ReportsRoute />);
    await expect.element(chart("10 doses on time: 0 of 10")).toBeInTheDocument();
    await expect.element(page.getByText("Next", { exact: true })).not.toBeInTheDocument();
    await expect.element(page.getByText("Days in a row on time")).not.toBeInTheDocument();
    await button("Report").click();
    await expect.element(page.getByText("No doses in this period")).toBeVisible();
    await expect.element(button("Year")).toBeVisible();
    await expect.element(button("Share report")).not.toBeInTheDocument();
  });

  test("a report that fails to load offers Try again", async () => {
    await openReport(show, {
      before: async (client) => {
        await seededDoses(client);
        client.failNext("report", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("The report didn't load.")).toBeVisible();
    await button("Try again").click();
    await expect
      .element(chart("10 on time, 2 late, 1 missed, 0 skipped. 77% on time"))
      .toBeVisible();
  });

  test("offline before the report was ever loaded, it says so and the period picker stays", async () => {
    onlineManager.setOnline(false);
    await show(<ReportsRoute />);
    await expect
      .element(page.getByText("Your achievements show up when you're back online."))
      .toBeVisible();
    await button("Report").click();
    await expect
      .element(
        page.getByText("This report isn't on this phone yet. It shows up when you're back online."),
      )
      .toBeVisible();
    await expect.element(button("Month")).toBeVisible();
  });

  test("RHY-1: Your rhythm opens Progress with the streaks, the on-time share, the doses logged and 12 weeks of days", async () => {
    await openReports(show);
    await expect
      .element(page.getByRole("heading", { name: "Your rhythm" }))
      .not.toBeInTheDocument();
    for (const stat of [
      "Days in a row on time: 3",
      "Your record: 4",
      "On time: 80%",
      "Doses logged: 14",
    ]) {
      await expect.element(page.getByLabelText(stat, { exact: true })).toBeVisible();
    }
    await expect
      .element(chart("Last 12 weeks: 8 days with every dose, 1 with some, 0 with none"))
      .toBeVisible();
    await expect.element(page.getByText("Sep 12", { exact: true })).toBeVisible();
    await expect.element(page.getByText("Dec 4", { exact: true })).toBeVisible();
  });

  test("RHY-2: This month shows each medicine's on-time share, with no difference when last month had too few doses", async () => {
    await openReports(show);
    await expect.element(page.getByRole("heading", { name: "This month" })).toBeVisible();
    expect(page.getByText("75% on time", { exact: true }).elements()).toHaveLength(2);
    await expect.element(page.getByText(/from last month/)).not.toBeInTheDocument();
  });

  test("RHY-1 and RHY-2 in Portuguese: Seu ritmo reads in Portuguese", async () => {
    await openReports(show, { locale: "pt-BR" });
    await expect.element(button("Seu ritmo")).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Seu ritmo" })).not.toBeInTheDocument();
    await expect
      .element(page.getByLabelText("Dias seguidos no horário: 3", { exact: true }))
      .toBeVisible();
    await expect
      .element(page.getByLabelText("Doses registradas: 14", { exact: true }))
      .toBeVisible();
    await expect
      .element(chart("Últimas 12 semanas: 8 dias com todas as doses, 1 com algumas, 0 com nenhuma"))
      .toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Este mês" })).toBeVisible();
  });

  test.each([
    {
      locale: "en" as const,
      rhythm:
        "Streaks and on-time doses count from Dec 3, when your history came in from the old app.",
      onTime: "On time: 100%",
      logged: "Doses logged: 21",
      view: "Report",
      report: "Doses count from Dec 3, when your history came in from the old app.",
      chart: "1 on time, 0 late, 0 missed, 0 skipped. 100% on time",
    },
    {
      locale: "pt-BR" as const,
      rhythm:
        "Os dias seguidos e as doses no horário contam a partir de 3 de dez., quando seu histórico veio do app antigo.",
      onTime: "No horário: 100%",
      logged: "Doses registradas: 21",
      view: "Relatório",
      report: "As doses contam a partir de 3 de dez., quando seu histórico veio do app antigo.",
      chart: "1 no horário, 0 com atraso, 0 doses não tomadas, 0 doses puladas. 100% no horário",
    },
  ])(
    "IMP-2: after an import, the numbers say from which day they count ($locale)",
    async (words) => {
      await show(<ReportsRoute />, {
        locale: words.locale,
        timeZone: () => timeZone,
        before: async (client) => {
          vi.setSystemTime(on(12, 3, 7));
          const scheduleId = client.newId();
          await client.importLegacyData({
            sourceVersion: "5.x",
            timeZone,
            badges: [],
            medicines: [
              {
                name: "Losartana",
                form: "pill",
                status: "active",
                createdAt: on(11, 1, 7).toISOString(),
                refills: [],
                schedules: [{ ...daily(client, "08:00", "2026-11-01"), id: scheduleId }],
                doses: Array.from({ length: 20 }, (_, index) => {
                  const at = on(11, index + 1, 8).toISOString();
                  return {
                    scheduleId,
                    dueAt: at,
                    takenAt: at,
                    amount: 1,
                    status: "taken" as const,
                  };
                }),
              },
            ],
          });
          const [losartana] = await client.listMedicines();
          vi.setSystemTime(on(12, 3, 10));
          await take(client, losartana!.id, on(12, 3, 8));
        },
      });
      await expect.element(page.getByText(words.rhythm)).toBeVisible();
      await expect.element(page.getByLabelText(words.onTime, { exact: true })).toBeVisible();
      await expect.element(page.getByLabelText(words.logged, { exact: true })).toBeVisible();
      await button(words.view).click();
      await expect.element(page.getByText(words.report)).toBeVisible();
      await expect.element(chart(words.chart)).toBeVisible();
    },
  );

  test("Your rhythm that fails to load offers Try again", async () => {
    await openReports(show, {
      before: async (client) => {
        await seededDoses(client);
        client.failNext("rhythm", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("Your rhythm didn't load.")).toBeVisible();
    await button("Try again").click();
    await expect.element(page.getByLabelText("Doses logged: 14", { exact: true })).toBeVisible();
  });

  test("ACH-5: the earned badges show with the reports, with the next ones and their progress", async () => {
    await openReports(show);
    await expect.element(page.getByRole("heading", { name: "Achievements" })).toBeVisible();
    for (const badge of ["10 doses on time", "3 days in a row on time", "10 doses taken"]) {
      await expect.element(page.getByText(badge, { exact: true })).toBeVisible();
    }
    expect(page.getByText("Earned Dec 4, 2026", { exact: true }).elements()).toHaveLength(3);
    await expect.element(page.getByText("Next", { exact: true })).toBeVisible();
    await expect.element(chart("25 doses on time: 12 of 25")).toBeInTheDocument();
    await expect.element(chart("7 days in a row on time: 3 of 7")).toBeInTheDocument();
    await expect.element(chart("25 doses taken: 14 of 25")).toBeInTheDocument();
  });

  test("ACH-5 in Portuguese: the badges read in Portuguese", async () => {
    await openReports(show, { locale: "pt-BR" });
    await expect.element(page.getByRole("heading", { name: "Conquistas" })).toBeVisible();
    await expect.element(page.getByText("10 doses tomadas", { exact: true })).toBeVisible();
    expect(
      page.getByText("Conquistada em 4 de dez. de 2026", { exact: true }).elements(),
    ).toHaveLength(3);
    await expect.element(chart("7 dias seguidos no horário: 3 de 7")).toBeInTheDocument();
  });

  test("ACH-5: after the subscription ends, the reports and badges still read", async () => {
    await openReports(show, {
      before: async (client) => {
        await seededDoses(client);
        client.lapse();
      },
    });
    await expect.element(chart("25 doses on time: 12 of 25")).toBeInTheDocument();
    await button("Report").click();
    await expect
      .element(chart("10 on time, 2 late, 1 missed, 0 skipped. 77% on time"))
      .toBeVisible();
  });

  test("badges that fail to load offer Try again", async () => {
    await openReports(show, {
      before: async (client) => {
        await seededDoses(client);
        client.failNext("achievements", new Error("connection reset"));
      },
    });
    await expect.element(page.getByText("Your achievements didn't load.")).toBeVisible();
    await button("Try again").click();
    await expect.element(chart("25 doses on time: 12 of 25")).toBeInTheDocument();
  });
});
