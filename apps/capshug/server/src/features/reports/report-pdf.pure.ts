import type { DoseUnit, MedicineForm, ScheduleView } from "../medicines/domain.ts";
import { a4, pdfBytes, textWidth, wrapText, type PdfFont, type PdfMark } from "./pdf.pure.ts";
import type { Outcomes, Report, ReportMedicine, ReportPeriod } from "./report.pure.ts";

export type ReportLanguage = "en" | "pt-BR";

type Noun = readonly [one: string, many: string];
type RepeatUnit = Extract<ScheduleView, { kind: "times" }>["unit"];

interface ReportWords {
  fileName: string;
  title: string;
  periods: Record<ReportPeriod, string>;
  date(year: string, month: number, day: string): string;
  decimal: string;
  summary: string;
  onTimeShare(percent: number, onTime: number, total: number): string;
  noDoses: string;
  counts: Record<keyof Omit<Outcomes, "total" | "onTimePercent">, string>;
  byMedicine: string;
  noMedicines: string;
  columns: readonly [string, string, string, string, string, string];
  noShare: string;
  archived: string;
  takenAsNeeded(times: number): string;
  page(page: number, pages: number): string;
  weekdays: readonly string[];
  and: string;
  plural(amount: number): boolean;
  countNouns: Partial<Record<MedicineForm, Noun>>;
  unitNouns: Record<Exclude<DoseUnit, "count">, Noun>;
  fallbackCount: Noun;
  repeat(every: number, unit: RepeatUnit): string;
  onWeekdays(days: string): string;
  cycle(onDays: number, offDays: number): string;
  atTimes(times: string): string;
  interval(hours: number, first: string): string;
  afterLast(hours: number): string;
  asNeeded: string;
}

const englishMonths = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const english: ReportWords = {
  fileName: "capshug-report",
  title: "Medicine report",
  periods: {
    week: "Last 7 days",
    month: "Last 30 days",
    six_months: "Last 6 months",
    year: "Last 12 months",
  },
  date: (year, month, day) => `${englishMonths[month - 1]} ${Number(day)}, ${year}`,
  decimal: ".",
  summary: "Summary",
  onTimeShare: (percent, onTime, total) =>
    `Taken on time: ${percent}% (${onTime} of ${total} ${total === 1 ? "dose" : "doses"})`,
  noDoses: "No scheduled doses to count in this period yet.",
  counts: {
    onTime: "On time",
    late: "Late",
    missed: "Missed",
    skipped: "Skipped",
    asNeeded: "Taken as needed",
  },
  byMedicine: "By medicine",
  noMedicines: "No medicines in this period.",
  columns: ["Medicine", "On time", "Late", "Missed", "Skipped", "Taken on time"],
  noShare: "–",
  archived: "Archived",
  takenAsNeeded: (times) => `Taken as needed: ${times} ${times === 1 ? "time" : "times"}`,
  page: (page, pages) => `Page ${page} of ${pages}`,
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  and: "and",
  plural: (amount) => amount !== 1,
  countNouns: {
    capsule: ["capsule", "capsules"],
    pill: ["pill", "pills"],
    injection: ["injection", "injections"],
    patch: ["patch", "patches"],
    suppository: ["suppository", "suppositories"],
  },
  unitNouns: {
    ml: ["mL", "mL"],
    puff: ["puff", "puffs"],
    drop: ["drop", "drops"],
    spray: ["spray", "sprays"],
    g: ["g", "g"],
    iu: ["unit", "units"],
  },
  fallbackCount: ["unit", "units"],
  repeat: (every, unit) => (every === 1 ? `Every ${unit}` : `Every ${every} ${unit}s`),
  onWeekdays: (days) => ` on ${days}`,
  cycle: (onDays, offDays) => `, ${onDays} ${onDays === 1 ? "day" : "days"} on and ${offDays} off`,
  atTimes: (times) => ` at ${times}`,
  interval: (hours, first) =>
    `${hours === 1 ? "Every hour" : `Every ${hours} hours`} from ${first}`,
  afterLast: (hours) => `${hours} ${hours === 1 ? "hour" : "hours"} after the last dose`,
  asNeeded: "As needed",
};

const portugueseRepeats: Record<RepeatUnit, Noun> = {
  day: ["Todos os dias", "dias"],
  week: ["Toda semana", "semanas"],
  month: ["Todo mês", "meses"],
  year: ["Todo ano", "anos"],
};

const portuguese: ReportWords = {
  fileName: "capshug-relatorio",
  title: "Relatório de medicamentos",
  periods: {
    week: "Últimos 7 dias",
    month: "Últimos 30 dias",
    six_months: "Últimos 6 meses",
    year: "Últimos 12 meses",
  },
  date: (year, month, day) => `${day}/${String(month).padStart(2, "0")}/${year}`,
  decimal: ",",
  summary: "Resumo",
  onTimeShare: (percent, onTime, total) =>
    `Tomadas no horário: ${percent}% (${onTime} de ${total} ${total === 1 ? "dose" : "doses"})`,
  noDoses: "Ainda não há doses agendadas para contar neste período.",
  counts: {
    onTime: "No horário",
    late: "Com atraso",
    missed: "Não tomadas",
    skipped: "Puladas",
    asNeeded: "Quando precisou",
  },
  byMedicine: "Por medicamento",
  noMedicines: "Nenhum medicamento neste período.",
  columns: [
    "Medicamento",
    "No horário",
    "Com atraso",
    "Não tomadas",
    "Puladas",
    "Tomadas no horário",
  ],
  noShare: "–",
  archived: "Arquivado",
  takenAsNeeded: (times) => `Tomado quando precisou: ${times} ${times === 1 ? "vez" : "vezes"}`,
  page: (page, pages) => `Página ${page} de ${pages}`,
  weekdays: ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"],
  and: "e",
  plural: (amount) => amount >= 2,
  countNouns: {
    capsule: ["cápsula", "cápsulas"],
    pill: ["comprimido", "comprimidos"],
    injection: ["injeção", "injeções"],
    patch: ["adesivo", "adesivos"],
    suppository: ["supositório", "supositórios"],
  },
  unitNouns: {
    ml: ["mL", "mL"],
    puff: ["jato", "jatos"],
    drop: ["gota", "gotas"],
    spray: ["borrifada", "borrifadas"],
    g: ["g", "g"],
    iu: ["UI", "UI"],
  },
  fallbackCount: ["unidade", "unidades"],
  repeat: (every, unit) =>
    every === 1 ? portugueseRepeats[unit][0] : `A cada ${every} ${portugueseRepeats[unit][1]}`,
  onWeekdays: (days) => `, ${days},`,
  cycle: (onDays, offDays) =>
    `, ${onDays} ${onDays === 1 ? "dia" : "dias"} de uso e ${offDays} de pausa`,
  atTimes: (times) => ` às ${times}`,
  interval: (hours, first) =>
    `${hours === 1 ? "A cada hora" : `A cada ${hours} horas`} a partir das ${first}`,
  afterLast: (hours) => `${hours} ${hours === 1 ? "hora" : "horas"} após a última dose`,
  asNeeded: "Quando precisar",
};

export const reportWords: Record<ReportLanguage, ReportWords> = {
  en: english,
  "pt-BR": portuguese,
};

function listed(words: ReportWords, items: readonly string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${words.and} ${items.at(-1)}`;
}

function formatDate(words: ReportWords, date: string) {
  const [year = "", month = "1", day = ""] = date.split("-");
  return words.date(year, Number(month), day);
}

function amountOf(
  words: ReportWords,
  amount: number,
  medicine: Pick<ReportMedicine, "form" | "unit">,
) {
  const noun =
    medicine.unit === "count"
      ? (words.countNouns[medicine.form] ?? words.fallbackCount)
      : words.unitNouns[medicine.unit];
  const value = String(amount).replace(".", words.decimal);
  return `${value} ${noun[words.plural(amount) ? 1 : 0]}`;
}

export function scheduleWords(
  words: ReportWords,
  schedule: ScheduleView,
  medicine: Pick<ReportMedicine, "form" | "unit">,
) {
  const at = (time: string, amount: number) => `${time} (${amountOf(words, amount, medicine)})`;
  const label = schedule.label ? ` — ${schedule.label}` : "";
  switch (schedule.kind) {
    case "times": {
      const weekdays = schedule.weekdays
        ? words.onWeekdays(
            listed(
              words,
              schedule.weekdays.map((day) => words.weekdays[day - 1] ?? ""),
            ),
          )
        : "";
      const cycle = schedule.cycle
        ? words.cycle(schedule.cycle.onDays, schedule.cycle.offDays)
        : "";
      const times = listed(
        words,
        schedule.times.map(({ time, amount }) => at(time, amount)),
      );
      return `${words.repeat(schedule.every, schedule.unit)}${weekdays}${cycle}${words.atTimes(times)}${label}`;
    }
    case "interval":
      return `${words.interval(schedule.everyHours, at(schedule.first.time, schedule.first.amount))}${label}`;
    case "after_last":
      return `${words.afterLast(schedule.everyHours)} (${amountOf(words, schedule.first.amount, medicine)})${label}`;
    case "as_needed":
      return `${words.asNeeded}${label}`;
  }
}

const margin = 48;
const contentWidth = a4.width - margin * 2;
const numberColumns = [60, 60, 60, 60, 72] as const;
const headerGap = 6;
const columnGap = 10;
const nameWidth =
  contentWidth - numberColumns.reduce((total, width) => total + width, 0) - columnGap;
const detailWidth = contentWidth - (numberColumns.at(-1) ?? 0);
const footerSpace = 36;
const ink = 0;
const softInk = 0.3;
const faintInk = 0.45;
const ruleInk = 0.8;

class Layout {
  readonly pages: PdfMark[][] = [];
  private y = 0;

  constructor() {
    this.newPage();
  }

  get marks() {
    return this.pages.at(-1) ?? [];
  }

  newPage() {
    this.pages.push([]);
    this.y = a4.height - margin;
  }

  fits(height: number) {
    return this.y - height >= margin + footerSpace;
  }

  down(by: number) {
    this.y -= by;
  }

  text(x: number, size: number, font: PdfFont, text: string, gray = ink) {
    this.marks.push({ kind: "text", x, y: this.y, size, font, text, gray });
  }

  rightText(right: number, size: number, font: PdfFont, text: string, gray = ink) {
    this.text(right - textWidth(text, size, font), size, font, text, gray);
  }

  rule(gray = ruleInk) {
    this.marks.push({
      kind: "line",
      x1: margin,
      y1: this.y,
      x2: a4.width - margin,
      y2: this.y,
      gray,
    });
  }

  line(size: number, font: PdfFont, text: string, gray = ink, leading = size * 1.4) {
    for (const part of wrapText(text, contentWidth, size, font)) {
      if (!this.fits(leading)) this.newPage();
      this.down(leading);
      this.text(margin, size, font, part, gray);
    }
  }
}

function columnRights() {
  let right = margin + nameWidth + columnGap;
  return numberColumns.map((width) => (right += width));
}

const headerSize = 8.5;
const headerLeading = 10.5;
const nameSize = 10;
const nameLeading = 13;
const detailSize = 8.5;
const detailLeading = 11;
const rowPadding = 8;

function tableHeader(layout: Layout, words: ReportWords) {
  const [name, ...numbers] = words.columns;
  const rights = columnRights();
  const cells = [
    { lines: wrapText(name, nameWidth, headerSize, "bold"), right: null },
    ...numbers.map((title, index) => ({
      lines: wrapText(title, (numberColumns[index] ?? 0) - headerGap, headerSize, "bold"),
      right: rights[index] ?? 0,
    })),
  ];
  const rows = Math.max(...cells.map(({ lines }) => lines.length));
  for (let row = 0; row < rows; row += 1) {
    layout.down(headerLeading);
    for (const { lines, right } of cells) {
      const line = lines[row - (rows - lines.length)];
      if (line === undefined) continue;
      if (right === null) layout.text(margin, headerSize, "bold", line, faintInk);
      else layout.rightText(right, headerSize, "bold", line, faintInk);
    }
  }
  layout.down(5);
  layout.rule(faintInk);
}

function medicineRow(layout: Layout, words: ReportWords, medicine: ReportMedicine) {
  const title = medicine.strength ? `${medicine.name} ${medicine.strength}` : medicine.name;
  const names = wrapText(title, nameWidth, nameSize, "bold");
  const details = [
    ...medicine.schedules.map((schedule) => scheduleWords(words, schedule, medicine)),
    ...(medicine.asNeeded > 0 ? [words.takenAsNeeded(medicine.asNeeded)] : []),
    ...(medicine.archived ? [words.archived] : []),
  ].flatMap((detail) => wrapText(detail, detailWidth, detailSize, "regular"));
  const height = names.length * nameLeading + details.length * detailLeading + rowPadding;
  if (!layout.fits(height)) {
    layout.newPage();
    tableHeader(layout, words);
  }
  const share = medicine.onTimePercent === null ? words.noShare : `${medicine.onTimePercent}%`;
  const numbers = [medicine.onTime, medicine.late, medicine.missed, medicine.skipped]
    .map(String)
    .concat(share);
  const rights = columnRights();
  names.forEach((line, index) => {
    layout.down(nameLeading);
    layout.text(margin, nameSize, "bold", line);
    if (index > 0) return;
    numbers.forEach((value, column) =>
      layout.rightText(rights[column] ?? 0, nameSize, "regular", value),
    );
  });
  for (const line of details) {
    layout.down(detailLeading);
    layout.text(margin, detailSize, "regular", line, faintInk);
  }
  layout.down(rowPadding / 2 + 2);
  layout.rule();
  layout.down(rowPadding / 2 - 2);
}

export interface ReportPdf {
  fileName: string;
  bytes: Uint8Array<ArrayBuffer>;
}

export function reportPdf(report: Report, language: ReportLanguage): ReportPdf {
  const words = reportWords[language];
  const layout = new Layout();
  const { outcomes } = report;
  layout.line(10, "bold", "Capshug", faintInk);
  layout.line(20, "bold", words.title, ink, 26);
  layout.line(
    11,
    "regular",
    `${words.periods[report.period]}: ${formatDate(words, report.fromDate)} – ${formatDate(words, report.toDate)}`,
    softInk,
    18,
  );
  layout.down(14);
  layout.line(13, "bold", words.summary, ink, 18);
  layout.line(
    11,
    "regular",
    outcomes.onTimePercent === null
      ? words.noDoses
      : words.onTimeShare(outcomes.onTimePercent, outcomes.onTime, outcomes.total),
    ink,
    18,
  );
  const counts = (["onTime", "late", "missed", "skipped"] as const)
    .map((key) => `${words.counts[key]} ${outcomes[key]}`)
    .concat(outcomes.asNeeded > 0 ? [`${words.counts.asNeeded} ${outcomes.asNeeded}`] : []);
  layout.line(10, "regular", counts.join(" · "), softInk, 16);
  layout.down(14);
  layout.line(13, "bold", words.byMedicine, ink, 18);
  if (report.byMedicine.length === 0) {
    layout.line(11, "regular", words.noMedicines, softInk, 18);
  } else {
    layout.down(4);
    tableHeader(layout, words);
    for (const medicine of report.byMedicine) medicineRow(layout, words, medicine);
  }
  const pages = layout.pages.map((marks, index): PdfMark[] => {
    const footer = words.page(index + 1, layout.pages.length);
    return [
      ...marks,
      {
        kind: "text",
        x: a4.width - margin - textWidth(footer, 8, "regular"),
        y: margin - 12,
        size: 8,
        font: "regular",
        text: footer,
        gray: faintInk,
      },
    ];
  });
  return {
    fileName: `${words.fileName}-${report.fromDate}-${report.toDate}.pdf`,
    bytes: pdfBytes(pages, `Capshug — ${words.title}`),
  };
}
