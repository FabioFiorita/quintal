import type { Dose, History, MedicineActivity, Today } from "@capshug/contracts";
import {
  addDays,
  dayOrder,
  localDateOf,
  localDueOf,
  startOfDay,
  takeWindow,
} from "@capshug/contracts/rules";
import { dosesSince, MedicinesError, otherNames, personAsked } from "../medicines/domain.ts";
import type { DosesContext } from "./domain.ts";
import { settledStates } from "./planning.pure.ts";
import { doseOf, takingRefused } from "./view.pure.ts";

function earlier(a: string, b: string) {
  return a < b ? a : b;
}

export async function readToday(
  context: DosesContext,
  date: string,
  personId?: string,
): Promise<Omit<Today, "remindersStopOn" | "remindersStopAt" | "remindersStopReason">> {
  const person = await personAsked(context, personId);
  if (!person) return { date, timeZone: null, groups: [], missed: [], done: [], left: 0 };
  const now = context.now();
  const { timeZone } = person;
  const today = localDateOf(now, timeZone);
  const states = await settledStates(
    context,
    earlier(startOfDay(date, timeZone), dosesSince(now)),
    personId,
  );
  const names = new Map(states.map(({ medicine }) => [medicine.id, medicine.name]));
  const pending = new Map<string, Dose[]>();
  const missed: Dose[] = [];
  const done: Dose[] = [];
  for (const state of states) {
    if (state.medicine.status === "archived") continue;
    const takeable = takingRefused(state, now) === null;
    for (const record of state.doses) {
      const day =
        state.timeZone === timeZone
          ? record.localDue.slice(0, 10)
          : localDateOf(record.dueAt, timeZone);
      const onDay = day === date;
      const dose = doseOf(record, now);
      if (dose.status === "taken" || dose.status === "skipped") {
        if (onDay) done.push(dose);
      } else if (!takeable) {
        continue;
      } else if (dose.status === "missed") {
        if (onDay) missed.push(dose);
      } else if (onDay || (date === today && day < date)) {
        pending.set(dose.dueAt, [...(pending.get(dose.dueAt) ?? []), dose]);
      }
    }
  }
  const inOrder = dayOrder<Dose>(({ medicineId }) => names.get(medicineId) ?? "");
  const groups = [...pending.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dueAt, doses]) => ({
      dueAt,
      time: localDueOf(dueAt, timeZone).slice(11),
      doses: doses.sort(inOrder),
    }));
  return {
    date,
    timeZone,
    groups,
    missed: missed.sort(inOrder),
    done: done.sort(inOrder),
    left: groups.reduce((total, group) => total + group.doses.length, 0),
  };
}

interface UpcomingDose {
  personId: string;
  person: string | null;
  takeFrom: string;
  takeUntil: string | null;
  id: string;
  version: number;
  medicineId: string;
  name: string;
  localDue: string;
  dueAt: string;
  missedAt: string | null;
}

export async function readUpcoming(
  context: DosesContext,
): Promise<{ timeZone: string | null; doses: UpcomingDose[] }> {
  const people = await context.store.people(context.accountId);
  const holder = people.find(({ isSelf }) => isSelf);
  if (!holder) return { timeZone: null, doses: [] };
  const now = context.now();
  const { timeZone } = holder;
  const names = otherNames(people);
  const until = startOfDay(addDays(localDateOf(now, timeZone), 2), timeZone);
  const doses: UpcomingDose[] = [];
  for (const state of await settledStates(context, dosesSince(now))) {
    if (takingRefused(state, now) !== null) continue;
    const pending = state.doses
      .filter(({ status, dueAt }) => status === "pending" && dueAt >= now)
      .map(({ dueAt }) => dueAt)
      .sort();
    for (const record of state.doses) {
      const dose = doseOf(record, now);
      if (dose.status !== "pending" && dose.status !== "late") continue;
      if (dose.dueAt >= until) continue;
      const { id, version, medicineId, localDue, dueAt, missedAt } = dose;
      const next = pending.find((at) => at > dueAt) ?? null;
      const schedule = state.schedules.find(({ seriesId }) => seriesId === record.seriesId);
      const { from, until: reviewAt } = takeWindow(dose, next, schedule?.rule.kind);
      doses.push({
        id,
        version,
        medicineId,
        personId: state.medicine.personId,
        person: names.get(state.medicine.personId) ?? null,
        name: state.medicine.name,
        localDue,
        dueAt,
        missedAt,
        takeFrom: new Date(from).toISOString(),
        takeUntil: reviewAt === null ? null : new Date(reviewAt).toISOString(),
      });
    }
  }
  return { timeZone, doses: doses.sort(dayOrder(({ name }) => name)) };
}

export async function readHistory(
  context: DosesContext,
  date: string,
  personId?: string,
): Promise<History> {
  const person = await personAsked(context, personId);
  if (!person) return { date, timeZone: null, doses: [], refills: [] };
  const { timeZone } = person;
  const now = context.now();
  const [records, refills] = await Promise.all([
    context.doses.dosesDue(
      context.accountId,
      startOfDay(addDays(date, -1), timeZone),
      startOfDay(addDays(date, 2), timeZone),
      personId,
    ),
    context.store.refills(
      context.accountId,
      startOfDay(date, timeZone),
      startOfDay(addDays(date, 1), timeZone),
      personId,
    ),
  ]);
  return {
    date,
    timeZone,
    doses: records
      .filter(({ localDue }) => localDue.startsWith(date))
      .map((record) => doseOf(record, now)),
    refills,
  };
}

export async function readMedicineActivity(
  context: DosesContext,
  medicineId: string,
): Promise<MedicineActivity> {
  const owner = await context.store.medicineAccount(medicineId);
  if (owner !== context.accountId) throw new MedicinesError("medicine_not_found");
  const now = context.now();
  const limit = context.limits.recentActivity;
  const [records, refills, pauses] = await Promise.all([
    context.doses.recentDoses(medicineId, now, limit),
    context.store.recentRefills(medicineId, limit),
    context.doses.endedPauses(medicineId, now, limit),
  ]);
  return { doses: records.map((record) => doseOf(record, now)), refills, pauses };
}
