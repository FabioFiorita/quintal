import type { DosesContext } from "../doses/domain.ts";
import type { DoseRecord } from "../doses/plan.pure.ts";
import { doseState } from "../doses/status.pure.ts";
import {
  dosesSince,
  MedicinesError,
  personAsked,
  personOf,
  scheduleView,
  type MedicineState,
} from "../medicines/domain.ts";
import { addDays, localDateOf, startOfDay } from "../medicines/occurrences.pure.ts";
import {
  reportPdf,
  type ReportLanguage,
  type ReportPdf,
  type TranslateReportPdf,
} from "./report-pdf.pure.ts";
import {
  buildReport,
  reportBuckets,
  streakBetween,
  streakLookbackDays,
  type Outcome,
  type PricedRefill,
  type Report,
  type ReportMedicineFacts,
  type ReportPeriod,
  type SettledDose,
} from "./report.pure.ts";

export interface ReportQuery {
  period: ReportPeriod;
  personId?: string;
  medicineId?: string;
}

export interface ReportPdfQuery extends ReportQuery {
  language: ReportLanguage;
}

const utc = "UTC";

export type TakenDose = Pick<DoseRecord, "source" | "dueAt"> & { takenAt: string };

export function takenOutcome(context: DosesContext, dose: TakenDose) {
  if (dose.source === "as_needed") return "asNeeded";
  return context.rules.doseTiming(dose, dose.takenAt) === "late" ? "late" : "onTime";
}

function outcomeOf(context: DosesContext, record: DoseRecord, now: string): Outcome | null {
  if (record.status === "taken" && record.takenAt !== null) {
    return takenOutcome(context, { ...record, takenAt: record.takenAt });
  }
  if (record.source === "as_needed") return null;
  const state = doseState(record, now, context.rules.doseWindows);
  return state === "missed" || state === "skipped" ? state : null;
}

function factsOf({ medicine, schedules }: MedicineState): ReportMedicineFacts {
  return {
    medicineId: medicine.id,
    name: medicine.name,
    strength: medicine.strength,
    color: medicine.color,
    form: medicine.form,
    unit: medicine.unit,
    archived: medicine.status === "archived",
    schedules: schedules.map(scheduleView),
  };
}

async function reported(context: DosesContext, { medicineId, personId }: ReportQuery) {
  const since = dosesSince(context.now());
  if (medicineId === undefined) {
    const [person, states] = await Promise.all([
      personAsked(context, personId),
      context.store.medicines(context.accountId, since, personId),
    ]);
    return { person, states };
  }
  const state = await context.store.medicine(context.accountId, medicineId, since);
  if (!state || (personId !== undefined && state.medicine.personId !== personId)) {
    throw new MedicinesError("medicine_not_found");
  }
  return { person: await personOf(context, state.medicine.personId), states: [state] };
}

export interface DoseScope {
  timeZone: string;
  personId: string | undefined;
  medicineId: string | undefined;
  now: string;
  countsFrom: string | null;
}

export async function doseScope(
  context: DosesContext,
  timeZone: string,
  personId?: string,
  medicineId?: string,
): Promise<DoseScope> {
  const importedAt = await context.doses.historyImportedAt(context.accountId);
  return {
    timeZone,
    personId,
    medicineId,
    now: context.now(),
    countsFrom: importedAt === undefined ? null : localDateOf(importedAt, timeZone),
  };
}

export function withImportedDays(scope: DoseScope): DoseScope {
  return { ...scope, countsFrom: null };
}

export function countedDoses({ countsFrom }: DoseScope, doses: readonly SettledDose[]) {
  return countsFrom === null ? [...doses] : doses.filter(({ date }) => date >= countsFrom);
}

export function startsAfter({ countsFrom }: DoseScope, firstDay: string) {
  return countsFrom !== null && countsFrom > firstDay ? countsFrom : null;
}

export async function settledDoses(
  context: DosesContext,
  scope: DoseScope,
  from: string,
  to: string,
): Promise<SettledDose[]> {
  const records = await context.doses.dosesDue(
    context.accountId,
    startOfDay(addDays(from, -1), scope.timeZone),
    startOfDay(addDays(to, 2), scope.timeZone),
    scope.personId,
  );
  const settled = records.flatMap((record): SettledDose[] => {
    const date = record.localDue.slice(0, 10);
    if (date < from || date > to) return [];
    if (scope.medicineId !== undefined && record.medicineId !== scope.medicineId) return [];
    const outcome = outcomeOf(context, record, scope.now);
    return outcome === null
      ? []
      : [{ medicineId: record.medicineId, date, time: record.localDue.slice(11, 16), outcome }];
  });
  return countedDoses(scope, settled);
}

async function pricedRefills(
  context: DosesContext,
  scope: DoseScope,
  from: string,
  to: string,
): Promise<PricedRefill[]> {
  const refills = await context.store.refills(
    context.accountId,
    startOfDay(from, scope.timeZone),
    startOfDay(addDays(to, 1), scope.timeZone),
    scope.personId,
  );
  return refills.flatMap(({ medicineId, priceCents, currency, occurredAt }) =>
    priceCents === null ||
    currency === null ||
    (scope.medicineId !== undefined && medicineId !== scope.medicineId)
      ? []
      : [{ medicineId, priceCents, currency, date: localDateOf(occurredAt, scope.timeZone) }],
  );
}

export async function streakDays(
  context: DosesContext,
  scope: DoseScope,
  today: string,
  known: { fromDate: string; doses: readonly SettledDose[] } = {
    fromDate: addDays(today, 1),
    doses: [],
  },
) {
  const recent = streakBetween(known.doses, known.fromDate, today);
  const lookbackStart = addDays(today, 1 - streakLookbackDays);
  if (!recent.unbroken || known.fromDate <= lookbackStart) return recent.days;
  const before = addDays(known.fromDate, -1);
  const earlier = streakBetween(
    await settledDoses(context, scope, lookbackStart, before),
    lookbackStart,
    before,
  );
  return recent.days + earlier.days;
}

async function personalReport(context: DosesContext, query: ReportQuery) {
  const now = context.now();
  const { person, states } = await reported(context, query);
  const timeZone = person?.timeZone ?? utc;
  const today = localDateOf(now, timeZone);
  const fromDate = reportBuckets(query.period, today)[0]?.startDate ?? today;
  const scope = await doseScope(context, timeZone, query.personId, query.medicineId);
  const [doses, refills] = person
    ? await Promise.all([
        settledDoses(context, scope, fromDate, today),
        pricedRefills(context, scope, fromDate, today),
      ])
    : [[], []];
  const report = buildReport({
    period: query.period,
    medicineId: query.medicineId ?? null,
    today,
    timeZone: person?.timeZone ?? null,
    countsFrom: startsAfter(scope, fromDate),
    medicines: states.map(factsOf),
    doses,
    refills,
    streakDays: person ? await streakDays(context, scope, today, { fromDate, doses }) : 0,
  });
  return { report, name: person?.name || null };
}

export async function readReport(context: DosesContext, query: ReportQuery): Promise<Report> {
  return (await personalReport(context, query)).report;
}

export async function readReportPdf(
  context: DosesContext,
  query: ReportPdfQuery,
  translate: TranslateReportPdf,
): Promise<ReportPdf> {
  const { report, name } = await personalReport(context, query);
  return reportPdf(report, query.language, translate, context.rules.doseVerb, name);
}
