import { doseVerb } from "@capshug/contracts";
import { translator, type Locale } from "@capshug/i18n";
import { extractText, getDocumentProxy } from "unpdf";
import { expect, test } from "vitest";
import { winAnsi } from "./pdf.pure.ts";
import { reportPdf } from "./report-pdf.pure.ts";
import { buildReport, type Report, type ReportMedicineFacts } from "./report.pure.ts";

function medicine(index: number, name = `Remédio ${index}`): ReportMedicineFacts {
  return {
    medicineId: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
    name,
    strength: null,
    color: "blue",
    form: "liquid",
    unit: "ml",
    archived: false,
    schedules: [
      {
        id: `series-${index}`,
        kind: "interval",
        startsOn: "2026-12-01",
        everyHours: 8,
        first: { time: "06:00", amount: 2.5 },
        label: null,
        effectiveFrom: "2026-12-01T09:00:00.000Z",
      },
    ],
  };
}

async function pagesOf(bytes: Uint8Array) {
  const document = await getDocumentProxy(new Uint8Array(bytes));
  return (await extractText(document)).text;
}

function pdfIn(language: Locale, report: Report) {
  return reportPdf(report, language, (key, values) => translator(language)(key, values), doseVerb)
    .bytes;
}

function reportWith(medicines: ReportMedicineFacts[]) {
  return buildReport({
    period: "week",
    medicineId: null,
    today: "2026-12-04",
    countsFrom: null,
    timeZone: "America/Sao_Paulo",
    medicines,
    doses: [],
    refills: [],
    streakDays: 0,
  });
}

test("many medicines flow onto more pages, each with the table header and its number", async () => {
  const many = Array.from({ length: 60 }, (_, index) => medicine(index + 1));
  const pages = await pagesOf(pdfIn("pt-BR", reportWith(many)));
  expect(pages.length).toBeGreaterThan(1);
  pages.forEach((page, index) => {
    expect(page).toContain(`Página ${index + 1} de ${pages.length}`);
    expect(page).toContain("Medicamento");
  });
  expect(pages.join("\n")).toContain("Remédio 60");
  expect(pages[0]).toContain("A cada 8 horas a partir das 06:00 (2,5 mL)");
});

test("letters the PDF's font lacks lose their accent, and anything else becomes a question mark", async () => {
  expect(winAnsi("Ação — 💊 ő")).toEqual([
    0x41, 0xe7, 0xe3, 0x6f, 0x20, 0x97, 0x20, 0x3f, 0x20, 0x6f,
  ]);
  const [page] = await pagesOf(pdfIn("en", reportWith([medicine(1, "Vitamina 💊 Ő")])));
  expect(page).toContain("Vitamina ? O");
  expect(page).toContain("Every 8 hours from 06:00 (2.5 mL)");
});
