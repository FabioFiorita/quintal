import type { LocalCapshugClient } from "@capshug/client/local";
import type { ChapterFact } from "@capshug/contracts";
import { setRouterHistory } from "@quintal/mobile-testing/expo-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import RhythmMonthRoute from "../../app/(tabs)/(reports)/rhythm/months/[month].tsx";
import { useTestScreen } from "../../testing/screen.tsx";

type MonthSummary = NonNullable<Awaited<ReturnType<LocalCapshugClient["summarizeMonth"]>>>;

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const deviceClock = { timeZone: () => timeZone };

function localDay(instant: Date) {
  const pad = (number: number) => String(number).padStart(2, "0");
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`;
}

const days = [
  { date: new Date(2026, 9, 30), taken: 0 },
  { date: new Date(2026, 9, 31), taken: 0 },
  { date: new Date(2026, 10, 29), taken: 5 },
  { date: new Date(2026, 10, 30), taken: 10 },
];

async function liveTwoMonths(client: LocalCapshugClient) {
  const times = Array.from({ length: 10 }, (_, index) => ({
    time: `08:${String(index * 5).padStart(2, "0")}`,
    amount: 1,
  }));
  vi.setSystemTime(new Date(2026, 9, 30, 7));
  const losartana = await client.createMedicine({
    id: client.newId(),
    name: "Losartana",
    form: "pill",
    stock: 300,
    schedules: [
      { id: client.newId(), kind: "times", startsOn: "2026-10-30", times, every: 1, unit: "day" },
    ],
  });
  for (const { date, taken } of days) {
    const day = localDay(date);
    vi.setSystemTime(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 9));
    await client.day(day);
    const { doses } = await client.history(day);
    const due = doses.filter(({ medicineId }) => medicineId === losartana.id).slice(0, taken);
    if (due.length === 0) continue;
    await client.takeDoses({
      doses: due.map(({ id, version }) => ({ id, version })),
      takenAt: new Date(date.getFullYear(), date.getMonth(), date.getDate(), 8, 5).toISOString(),
    });
  }
  vi.setSystemTime(new Date(2026, 11, 1, 9, 30));
  const summary = await client.summarizeMonth("2026-11");
  if (summary === null) throw new Error("November made no summary");
  return summary;
}

function written(facts: readonly ChapterFact[]) {
  return facts.map((fact) =>
    "onTimePercent" in fact ? `${fact.onTimePercent}% of these were on time.` : "A full month.",
  );
}

describe("RHY-5: the month's summary", () => {
  const { show } = useTestScreen();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    setRouterHistory({ params: { month: "2026-11" } });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("RHY-5: the summary push's page shows the month's numbers, its badges and its sentences", async () => {
    let summary: MonthSummary | null = null;
    const harness = await show(<RhythmMonthRoute />, {
      ...deviceClock,
      before: async (client) => {
        summary = await liveTwoMonths(client);
        client.chapterModel.answer({ sentences: written(summary.facts) });
      },
    });
    const { onTime, due, onTimePercent, bestStreak, difference, facts } = summary!;
    expect(difference).not.toBeNull();
    expect(facts.length).toBeGreaterThan(0);
    await expect.element(page.getByRole("heading", { name: "November 2026" })).toBeVisible();
    await expect.element(page.getByLabelText(`On time: ${onTimePercent}%`)).toBeVisible();
    await expect
      .element(page.getByLabelText(`Most days in a row on time: ${bestStreak}`))
      .toBeVisible();
    await expect.element(page.getByText(`${onTime} of ${due} doses on time`)).toBeVisible();
    await expect.element(page.getByText(`+${difference}% from October`)).toBeVisible();
    await expect.element(page.getByText("10 doses taken")).toBeVisible();
    for (const sentence of written(facts)) {
      await expect.element(page.getByRole("button", { name: sentence })).toBeVisible();
    }
    expect((await harness.client.rhythmMonth("2026-11")).sentences).toEqual(written(facts));
  });

  test("RHY-5: without consent the month shows facts without requesting AI writing", async () => {
    let writeMonth;
    await show(<RhythmMonthRoute />, {
      ...deviceClock,
      aiChoice: { enabled: true, consented: false },
      before: async (client) => {
        await liveTwoMonths(client);
        writeMonth = vi.spyOn(client, "writeMonth");
      },
    });
    await expect.element(page.getByRole("heading", { name: "November 2026" })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: /^Your steadiest time is/ }))
      .toBeVisible();
    expect(writeMonth).not.toHaveBeenCalled();
  });

  test("RHY-5 in Portuguese: when the model fails, the facts read as plain lines", async () => {
    let summary: MonthSummary | null = null;
    await show(<RhythmMonthRoute />, {
      ...deviceClock,
      locale: "pt-BR",
      before: async (client) => {
        summary = await liveTwoMonths(client);
        client.chapterModel.breakDown(true);
      },
    });
    const { onTime, due, difference } = summary!;
    await expect.element(page.getByRole("heading", { name: "Novembro de 2026" })).toBeVisible();
    await expect.element(page.getByText(`${onTime} de ${due} doses no horário`)).toBeVisible();
    await expect.element(page.getByText(`+${difference}% em relação a outubro`)).toBeVisible();
    await expect.element(page.getByText("10 doses tomadas")).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: /^Seu horário mais constante é/ }))
      .toBeVisible();
  });

  test("RHY-5: a month with no summary says it didn't load and offers to try again", async () => {
    await show(<RhythmMonthRoute />, deviceClock);
    await expect.element(page.getByText("This summary didn't load.")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});
