import type { DoseUnit, DoseVerb, MedicineForm, ScheduleView } from "../medicines/domain.ts";
import { a4, pdfBytes, textWidth, wrapText, type PdfFont, type PdfMark } from "./pdf.pure.ts";
import type { Report, ReportMedicine, ReportPeriod } from "./report.pure.ts";

export type ReportLanguage = "en" | "pt-BR";

type RepeatUnit = Extract<ScheduleView, { kind: "times" }>["unit"];
type CountedForm = "capsule" | "pill" | "injection" | "patch" | "suppository";
type NamedUnit = "puff" | "drop" | "spray" | "iu";

export type ReportPdfWording =
  | "reportPdf.fileName"
  | "reportPdf.title"
  | `reportPdf.period.${ReportPeriod}`
  | "reportPdf.range"
  | "reportPdf.summary"
  | "reportPdf.onTimeOne"
  | "reportPdf.onTimeMany"
  | "reportPdf.noDoses"
  | "reportPdf.onTime"
  | "reportPdf.late"
  | "reportPdf.missed"
  | "reportPdf.skipped"
  | "reportPdf.asNeeded"
  | "reportPdf.byMedicine"
  | "reportPdf.noMedicines"
  | "reportPdf.medicine"
  | "reportPdf.share"
  | "reportPdf.archived"
  | "reportPdf.takenAsNeededOne"
  | "reportPdf.takenAsNeededMany"
  | "reportPdf.page"
  | "reportPdf.list"
  | `reportPdf.${CountedForm | "unit"}`
  | `reportPdf.${CountedForm | "unit"}One`
  | `reportPdf.every.${RepeatUnit}`
  | `reportPdf.every.${RepeatUnit}s`
  | "reportPdf.onWeekdays"
  | "reportPdf.cycleOne"
  | "reportPdf.cycleMany"
  | "reportPdf.atTimes"
  | "reportPdf.intervalOne"
  | "reportPdf.intervalMany"
  | "reportPdf.afterLastOne"
  | "reportPdf.afterLastMany"
  | `unit.${Exclude<DoseUnit, "count">}`
  | `unit.${NamedUnit}One`
  | "schedule.kind.as_needed";

const blankValues = {
  period: "",
  from: "",
  to: "",
  percent: "",
  onTime: "",
  total: "",
  times: "",
  page: "",
  pages: "",
  rest: "",
  last: "",
  every: "",
  schedule: "",
  days: "",
  onDays: "",
  offDays: "",
  hours: "",
  first: "",
};

type ReportPdfValues = Record<keyof typeof blankValues, string | number> & {
  context?: DoseVerb;
};

export type VerbOf = (...forms: readonly MedicineForm[]) => DoseVerb;

export type TranslateReportPdf = (key: ReportPdfWording, values: ReportPdfValues) => string;

interface Wording {
  t: (key: ReportPdfWording, values?: Partial<ReportPdfValues>) => string;
  language: ReportLanguage;
  verbOf: VerbOf;
  verb: DoseVerb;
}

const dateFormats: Record<ReportLanguage, Intl.DateTimeFormatOptions> = {
  en: { day: "numeric", month: "short", year: "numeric" },
  "pt-BR": { day: "2-digit", month: "2-digit", year: "numeric" },
};

const singularBelow: Record<ReportLanguage, (amount: number) => boolean> = {
  en: (amount) => amount === 1,
  "pt-BR": (amount) => amount < 2,
};

const countedForms: readonly MedicineForm[] = [
  "capsule",
  "pill",
  "injection",
  "patch",
  "suppository",
] satisfies CountedForm[];

function isCounted(form: MedicineForm): form is CountedForm {
  return countedForms.includes(form);
}

function isNamed(unit: DoseUnit): unit is NamedUnit {
  return unit === "puff" || unit === "drop" || unit === "spray" || unit === "iu";
}

function listed({ t }: Wording, items: readonly string[]) {
  if (items.length <= 1) return items.join("");
  return t("reportPdf.list", { rest: items.slice(0, -1).join(", "), last: items.at(-1) ?? "" });
}

function formatDate({ language }: Wording, date: string) {
  return new Intl.DateTimeFormat(language, { ...dateFormats[language], timeZone: "UTC" }).format(
    Date.parse(`${date}T00:00:00Z`),
  );
}

function weekdayName({ language }: Wording, day: number) {
  return new Intl.DateTimeFormat(language, { weekday: "short", timeZone: "UTC" }).format(
    Date.UTC(2024, 0, day),
  );
}

function amountOf(
  { t, language }: Wording,
  amount: number,
  medicine: Pick<ReportMedicine, "form" | "unit">,
) {
  const one = singularBelow[language](amount);
  const value = new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(amount);
  const { form, unit } = medicine;
  if (unit !== "count") {
    return `${value} ${one && isNamed(unit) ? t(`unit.${unit}One`) : t(`unit.${unit}`)}`;
  }
  const noun = isCounted(form) ? form : "unit";
  return `${value} ${one ? t(`reportPdf.${noun}One`) : t(`reportPdf.${noun}`)}`;
}

export function scheduleWords(
  wording: Wording,
  schedule: ScheduleView,
  medicine: Pick<ReportMedicine, "form" | "unit">,
) {
  const { t } = wording;
  const at = (time: string, amount: number) => `${time} (${amountOf(wording, amount, medicine)})`;
  const label = schedule.label ? ` — ${schedule.label}` : "";
  switch (schedule.kind) {
    case "times": {
      let text =
        schedule.every === 1
          ? t(`reportPdf.every.${schedule.unit}`)
          : t(`reportPdf.every.${schedule.unit}s`, { every: schedule.every });
      if (schedule.weekdays) {
        const days = listed(
          wording,
          schedule.weekdays.map((day) => weekdayName(wording, day)),
        );
        text = t("reportPdf.onWeekdays", { schedule: text, days });
      }
      if (schedule.cycle) {
        const { onDays, offDays } = schedule.cycle;
        text =
          onDays === 1
            ? t("reportPdf.cycleOne", { schedule: text, offDays })
            : t("reportPdf.cycleMany", { schedule: text, onDays, offDays });
      }
      const times = listed(
        wording,
        schedule.times.map(({ time, amount }) => at(time, amount)),
      );
      return `${t("reportPdf.atTimes", { schedule: text, times })}${label}`;
    }
    case "interval": {
      const first = at(schedule.first.time, schedule.first.amount);
      const text =
        schedule.everyHours === 1
          ? t("reportPdf.intervalOne", { first })
          : t("reportPdf.intervalMany", { hours: schedule.everyHours, first });
      return `${text}${label}`;
    }
    case "after_last": {
      const text =
        schedule.everyHours === 1
          ? t("reportPdf.afterLastOne")
          : t("reportPdf.afterLastMany", { hours: schedule.everyHours });
      return `${text} (${amountOf(wording, schedule.first.amount, medicine)})${label}`;
    }
    case "as_needed":
      return `${t("schedule.kind.as_needed")}${label}`;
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
const noShare = "–";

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

function tableHeader(layout: Layout, { t, verb }: Wording) {
  const [name, ...numbers] = [
    t("reportPdf.medicine"),
    t("reportPdf.onTime"),
    t("reportPdf.late"),
    t("reportPdf.missed", { context: verb }),
    t("reportPdf.skipped"),
    t("reportPdf.share", { context: verb }),
  ] as const;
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

function medicineRow(layout: Layout, wording: Wording, medicine: ReportMedicine) {
  const { t, verbOf } = wording;
  const title = medicine.strength ? `${medicine.name} ${medicine.strength}` : medicine.name;
  const names = wrapText(title, nameWidth, nameSize, "bold");
  const details = [
    ...medicine.schedules.map((schedule) => scheduleWords(wording, schedule, medicine)),
    ...(medicine.asNeeded === 1
      ? [t("reportPdf.takenAsNeededOne", { context: verbOf(medicine.form) })]
      : []),
    ...(medicine.asNeeded > 1
      ? [
          t("reportPdf.takenAsNeededMany", {
            times: medicine.asNeeded,
            context: verbOf(medicine.form),
          }),
        ]
      : []),
    ...(medicine.archived ? [t("reportPdf.archived")] : []),
  ].flatMap((detail) => wrapText(detail, detailWidth, detailSize, "regular"));
  const height = names.length * nameLeading + details.length * detailLeading + rowPadding;
  if (!layout.fits(height)) {
    layout.newPage();
    tableHeader(layout, wording);
  }
  const share = medicine.onTimePercent === null ? noShare : `${medicine.onTimePercent}%`;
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

function onTimeLine({ t, verb }: Wording, { onTimePercent, onTime, total }: Report["outcomes"]) {
  if (onTimePercent === null) return t("reportPdf.noDoses");
  return total === 1
    ? t("reportPdf.onTimeOne", { percent: onTimePercent, onTime, context: verb })
    : t("reportPdf.onTimeMany", { percent: onTimePercent, onTime, total, context: verb });
}

export function reportPdf(
  report: Report,
  language: ReportLanguage,
  translate: TranslateReportPdf,
  verbOf: VerbOf,
): ReportPdf {
  const wording: Wording = {
    t: (key, values = {}) => translate(key, { ...blankValues, ...values }),
    language,
    verbOf,
    verb: verbOf(...report.byMedicine.filter(({ total }) => total > 0).map(({ form }) => form)),
  };
  const { t, verb } = wording;
  const title = t("reportPdf.title");
  const layout = new Layout();
  const { outcomes } = report;
  layout.line(10, "bold", "Capshug", faintInk);
  layout.line(20, "bold", title, ink, 26);
  layout.line(
    11,
    "regular",
    t("reportPdf.range", {
      period: t(`reportPdf.period.${report.period}`),
      from: formatDate(wording, report.fromDate),
      to: formatDate(wording, report.toDate),
    }),
    softInk,
    18,
  );
  layout.down(14);
  layout.line(13, "bold", t("reportPdf.summary"), ink, 18);
  layout.line(11, "regular", onTimeLine(wording, outcomes), ink, 18);
  const counts = [
    `${t("reportPdf.onTime")} ${outcomes.onTime}`,
    `${t("reportPdf.late")} ${outcomes.late}`,
    `${t("reportPdf.missed", { context: verb })} ${outcomes.missed}`,
    `${t("reportPdf.skipped")} ${outcomes.skipped}`,
  ].concat(
    outcomes.asNeeded > 0
      ? [
          `${t("reportPdf.asNeeded", { context: verbOf(...report.byMedicine.filter(({ asNeeded }) => asNeeded > 0).map(({ form }) => form)) })} ${outcomes.asNeeded}`,
        ]
      : [],
  );
  layout.line(10, "regular", counts.join(" · "), softInk, 16);
  layout.down(14);
  layout.line(13, "bold", t("reportPdf.byMedicine"), ink, 18);
  if (report.byMedicine.length === 0) {
    layout.line(11, "regular", t("reportPdf.noMedicines"), softInk, 18);
  } else {
    layout.down(4);
    tableHeader(layout, wording);
    for (const medicine of report.byMedicine) medicineRow(layout, wording, medicine);
  }
  const pages = layout.pages.map((marks, index): PdfMark[] => {
    const footer = t("reportPdf.page", { page: index + 1, pages: layout.pages.length });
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
    fileName: `${t("reportPdf.fileName")}-${report.fromDate}-${report.toDate}.pdf`,
    bytes: pdfBytes(pages, `Capshug — ${title}`),
  };
}
