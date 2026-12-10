import {
  dosesSince,
  isFinished,
  medicineOf,
  MedicinesError,
  pauseInForce,
  planInput,
  planMedicineDoses,
  stockOf,
  type Medicine,
  type MedicinesContext,
  type MedicineState,
  type Refill,
} from "../medicines/domain.ts";
import { addDays, localDateOf, localDueOf, startOfDay } from "../medicines/occurrences.pure.ts";
import { nextNotifyAfterUndo } from "../reminders/notices.pure.ts";
import { todaysMove, type DoseRecord, type PlannedDose, type TodaysMove } from "./plan.pure.ts";
import { doseState, isMissedBy, type DoseState, type DoseTiming } from "./status.pure.ts";

export type DoseWrite =
  | { kind: "take"; dose: DoseRecord; takenAt: string; movementId: string; quantity: number }
  | { kind: "skip"; dose: DoseRecord }
  | { kind: "snooze"; dose: DoseRecord; until: string }
  | { kind: "undo"; dose: DoseRecord; nextNotifyAt: string | null }
  | { kind: "remove"; dose: DoseRecord }
  | {
      kind: "edit";
      dose: DoseRecord;
      status: DoseRecord["status"];
      takenAt: string | null;
      amount: number;
      dueAt: string;
      localDue: string;
      movementId: string;
      quantity: number;
    };

export interface PlanChanges {
  medicineId: string;
  insert: PlannedDose[];
  remove: string[];
}

export interface DoseStore {
  applyPlan(changes: PlanChanges[], now: string): Promise<void>;
  moveToday(medicineId: string, changes: TodaysMove, now: string): Promise<void>;
  seriesStarted(seriesIds: string[]): Promise<Record<string, string>>;
  dosesById(accountId: string, ids: string[]): Promise<DoseRecord[]>;
  dosesDue(accountId: string, from: string, until: string): Promise<DoseRecord[]>;
  recentDoses(medicineId: string, now: string, limit: number): Promise<DoseRecord[]>;
  movementOf(doseId: string): Promise<number | undefined>;
  doseAccount(doseId: string): Promise<string | undefined>;
  resolve(writes: DoseWrite[], now: string): Promise<void>;
  insertAsNeeded(
    dose: DoseRecord,
    movementId: string,
    quantity: number,
    now: string,
  ): Promise<void>;
  recordMissed(now: string, scope: { accountId: string } | { limit: number }): Promise<void>;
}

export interface DosesContext extends MedicinesContext {
  doses: DoseStore;
}

export interface Dose {
  id: string;
  medicineId: string;
  scheduleId: string | null;
  label: string | null;
  localDue: string;
  dueAt: string;
  amount: number;
  status: DoseState;
  missedAt: string | null;
  takenAt: string | null;
  timing: DoseTiming | null;
  snoozedUntil: string | null;
  source: DoseRecord["source"];
  version: number;
}

export interface Today {
  date: string;
  timeZone: string | null;
  groups: { dueAt: string; time: string; doses: Dose[] }[];
  missed: Dose[];
  done: Dose[];
  left: number;
}

export interface History {
  date: string;
  timeZone: string | null;
  doses: Dose[];
  refills: Refill[];
}

export interface MedicineActivity {
  doses: Dose[];
  refills: Refill[];
}

export interface DoseChanges {
  doses: Dose[];
  medicines: Medicine[];
}

export interface DoseVersion {
  id: string;
  version: number;
}

function earlier(a: string, b: string) {
  return a < b ? a : b;
}

function hasChanges(changes: PlanChanges) {
  return changes.insert.length > 0 || changes.remove.length > 0;
}

function planChanges(states: MedicineState[], now: string) {
  return states
    .map((state) => ({ medicineId: state.medicine.id, ...planMedicineDoses(state, now) }))
    .filter(hasChanges);
}

export async function planAhead(
  { store, doses }: Pick<DosesContext, "store" | "doses">,
  accountId: string,
  now: string,
) {
  const changes = planChanges(await store.medicines(accountId, dosesSince(now)), now);
  if (changes.length > 0) await doses.applyPlan(changes, now);
}

export function createDosesContext(
  parts: Omit<DosesContext, "syncDoses" | "moveTodaysDoses">,
): DosesContext {
  const context: DosesContext = {
    ...parts,
    syncDoses: (medicineIds) => syncDoses(context, medicineIds),
    moveTodaysDoses: (medicineId, seriesIds) => moveTodaysDoses(context, medicineId, seriesIds),
  };
  return context;
}

async function moveTodaysDoses(context: DosesContext, medicineId: string, seriesIds: string[]) {
  const now = context.now();
  const state = await context.store.medicine(context.accountId, medicineId, dosesSince(now));
  if (!state) return;
  const changed = state.schedules.filter(({ seriesId }) => seriesIds.includes(seriesId));
  const started = await context.doses.seriesStarted(seriesIds);
  const changes = todaysMove(planInput(state, now, now, now), changed, started);
  if (changes.move.length + changes.insert.length + changes.remove.length === 0) return;
  await context.doses.moveToday(medicineId, changes, now);
}

function statesOf(states: MedicineState[], medicineIds: string[]) {
  return states.filter(({ medicine }) => medicineIds.includes(medicine.id));
}

export async function syncDoses(context: DosesContext, medicineIds: string[]) {
  const now = context.now();
  const since = dosesSince(now);
  const states = statesOf(await context.store.medicines(context.accountId, since), medicineIds);
  const changes = planChanges(states, now);
  if (changes.length === 0) return states;
  await context.doses.applyPlan(changes, now);
  return statesOf(await context.store.medicines(context.accountId, since), medicineIds);
}

function doseOf(record: DoseRecord, context: DosesContext, now: string): Dose {
  const { doseWindows, doseTiming } = context.rules;
  return {
    id: record.id,
    medicineId: record.medicineId,
    scheduleId: record.seriesId,
    label: record.label,
    localDue: record.localDue,
    dueAt: record.dueAt,
    amount: record.amount,
    status: doseState(record, now, doseWindows),
    missedAt: record.missedAfter,
    takenAt: record.takenAt,
    timing: doseTiming(record, record.status === "taken" ? record.takenAt : null),
    snoozedUntil: record.snoozedUntil,
    source: record.source,
    version: record.version,
  };
}

function takingRefused(state: MedicineState, now: string) {
  if (state.medicine.status === "archived") return "medicine_archived" as const;
  if (pauseInForce(state.latestPause, now)) return "medicine_paused" as const;
  if (isFinished(state, now)) return "medicine_finished" as const;
  return null;
}

async function settledStates(context: DosesContext, since: string) {
  const { store, doses, accountId } = context;
  const now = context.now();
  let states = await store.medicines(accountId, since);
  if (states.some((state) => state.doses.some((dose) => isMissedBy(dose, now)))) {
    await doses.recordMissed(now, { accountId });
    states = await store.medicines(accountId, since);
  }
  const changes = planChanges(states, now);
  if (changes.length === 0) return states;
  await doses.applyPlan(changes, now);
  return store.medicines(accountId, since);
}

export async function readToday(
  context: DosesContext,
  date: string,
): Promise<Omit<Today, "remindersStopOn" | "remindersStopAt" | "remindersStopReason">> {
  const person = await context.store.selfPerson(context.accountId);
  if (!person) return { date, timeZone: null, groups: [], missed: [], done: [], left: 0 };
  const now = context.now();
  const { timeZone } = person;
  const today = localDateOf(now, timeZone);
  const states = await settledStates(context, earlier(startOfDay(date, timeZone), dosesSince(now)));
  const pending = new Map<string, { dose: Dose; name: string }[]>();
  const missed: { dose: Dose; name: string }[] = [];
  const done: { dose: Dose; name: string }[] = [];
  for (const state of states) {
    if (state.medicine.status === "archived") continue;
    const takeable = takingRefused(state, now) === null;
    for (const record of state.doses) {
      const onDay = record.localDue.startsWith(date);
      const dose = doseOf(record, context, now);
      const entry = { dose, name: state.medicine.name };
      if (dose.status === "taken" || dose.status === "skipped") {
        if (onDay) done.push(entry);
      } else if (!takeable) {
        continue;
      } else if (dose.status === "missed") {
        if (onDay) missed.push(entry);
      } else if (onDay || (date === today && record.localDue < date)) {
        pending.set(dose.dueAt, [...(pending.get(dose.dueAt) ?? []), entry]);
      }
    }
  }
  const ordered = (entries: { dose: Dose; name: string }[]) =>
    entries
      .sort(
        (a, b) =>
          a.dose.dueAt.localeCompare(b.dose.dueAt) ||
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) ||
          a.dose.id.localeCompare(b.dose.id),
      )
      .map(({ dose }) => dose);
  const groups = [...pending.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dueAt, entries]) => ({
      dueAt,
      time: localDueOf(dueAt, timeZone).slice(11),
      doses: ordered(entries),
    }));
  return {
    date,
    timeZone,
    groups,
    missed: ordered(missed),
    done: ordered(done),
    left: groups.reduce((total, group) => total + group.doses.length, 0),
  };
}

export interface UpcomingDose {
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
  const person = await context.store.selfPerson(context.accountId);
  if (!person) return { timeZone: null, doses: [] };
  const now = context.now();
  const { timeZone } = person;
  const until = startOfDay(addDays(localDateOf(now, timeZone), 2), timeZone);
  const doses: UpcomingDose[] = [];
  for (const state of await settledStates(context, dosesSince(now))) {
    if (takingRefused(state, now) !== null) continue;
    for (const record of state.doses) {
      const dose = doseOf(record, context, now);
      if (dose.status !== "pending" && dose.status !== "late") continue;
      if (dose.dueAt >= until) continue;
      const { id, version, medicineId, localDue, dueAt, missedAt } = dose;
      doses.push({ id, version, medicineId, name: state.medicine.name, localDue, dueAt, missedAt });
    }
  }
  doses.sort(
    (a, b) =>
      a.dueAt.localeCompare(b.dueAt) ||
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) ||
      a.id.localeCompare(b.id),
  );
  return { timeZone, doses };
}

export async function readHistory(context: DosesContext, date: string): Promise<History> {
  const person = await context.store.selfPerson(context.accountId);
  if (!person) return { date, timeZone: null, doses: [], refills: [] };
  const { timeZone } = person;
  const now = context.now();
  const [records, refills] = await Promise.all([
    context.doses.dosesDue(
      context.accountId,
      startOfDay(addDays(date, -1), timeZone),
      startOfDay(addDays(date, 2), timeZone),
    ),
    context.store.refills(
      context.accountId,
      startOfDay(date, timeZone),
      startOfDay(addDays(date, 1), timeZone),
    ),
  ]);
  return {
    date,
    timeZone,
    doses: records
      .filter(({ localDue }) => localDue.startsWith(date))
      .map((record) => doseOf(record, context, now)),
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
  const limit = context.rules.limits.recentActivity;
  const [records, refills] = await Promise.all([
    context.doses.recentDoses(medicineId, now, limit),
    context.store.recentRefills(medicineId, limit),
  ]);
  return { doses: records.map((record) => doseOf(record, context, now)), refills };
}

async function changesFor(
  context: DosesContext,
  doseIds: string[],
  states: MedicineState[],
): Promise<DoseChanges> {
  const now = context.now();
  const records = await context.doses.dosesById(context.accountId, doseIds);
  return {
    doses: records.map((record) => doseOf(record, context, now)),
    medicines: states.map((state) => medicineOf(state, now)),
  };
}

async function loadAction(context: DosesContext, asked: DoseVersion[]) {
  const ids = asked.map(({ id }) => id);
  const records = await context.doses.dosesById(context.accountId, ids);
  if (records.length !== ids.length) throw new MedicinesError("dose_not_found");
  const now = context.now();
  const states = await context.store.medicines(context.accountId, dosesSince(now));
  const byId = new Map(records.map((record) => [record.id, record]));
  const stateOf = new Map(states.map((state) => [state.medicine.id, state]));
  const doses = asked.flatMap(({ id, version }) => {
    const dose = byId.get(id);
    const state = dose && stateOf.get(dose.medicineId);
    return dose && state ? [{ dose, state, version }] : [];
  });
  const medicineIds = [...new Set(records.map(({ medicineId }) => medicineId))];
  return { now, doses, medicineIds, states: statesOf(states, medicineIds) };
}

async function finish(
  context: DosesContext,
  action: { medicineIds: string[]; states: MedicineState[] },
  writes: DoseWrite[],
  doseIds: string[],
) {
  if (writes.length === 0) return changesFor(context, doseIds, action.states);
  await context.doses.resolve(writes, context.now());
  return changesFor(context, doseIds, await syncDoses(context, action.medicineIds));
}

function refuseChanged(dose: DoseRecord, version: number, from: DoseRecord["status"][]) {
  if (dose.version !== version || !from.includes(dose.status)) {
    throw new MedicinesError("dose_changed");
  }
}

function refuseTaking(state: MedicineState, now: string) {
  const refused = takingRefused(state, now);
  if (refused) throw new MedicinesError(refused);
}

export function doseMovement(stock: number | null, amount: number) {
  if (stock === null) return 0;
  return -Math.min(amount, Math.max(stock, 0));
}

export async function takeDoses(
  context: DosesContext,
  asked: DoseVersion[],
  takenAt: string | undefined,
): Promise<DoseChanges> {
  const action = await loadAction(context, asked);
  const { now, doses } = action;
  const at = takenAt !== undefined && takenAt < now ? takenAt : now;
  const stockLeft = new Map<string, number | null>();
  const writes: DoseWrite[] = [];
  for (const { dose, state, version } of doses) {
    if (dose.status === "taken") continue;
    refuseChanged(dose, version, ["pending", "missed"]);
    refuseTaking(state, now);
    const stock = stockLeft.has(dose.medicineId)
      ? (stockLeft.get(dose.medicineId) ?? null)
      : stockOf(state);
    const quantity = doseMovement(stock, dose.amount);
    stockLeft.set(dose.medicineId, stock === null ? null : stock + quantity);
    writes.push({ kind: "take", dose, takenAt: at, movementId: context.newId(), quantity });
  }
  return finish(
    context,
    action,
    writes,
    asked.map(({ id }) => id),
  );
}

export async function skipDoses(context: DosesContext, asked: DoseVersion[]) {
  const action = await loadAction(context, asked);
  const { now, doses } = action;
  const writes: DoseWrite[] = [];
  for (const { dose, state, version } of doses) {
    if (dose.status === "skipped") continue;
    refuseChanged(dose, version, ["pending", "missed"]);
    refuseTaking(state, now);
    writes.push({ kind: "skip", dose });
  }
  return finish(
    context,
    action,
    writes,
    asked.map(({ id }) => id),
  );
}

export async function snoozeDoses(
  context: DosesContext,
  asked: DoseVersion[],
  minutes: number,
  snoozedAt: string | undefined,
) {
  const action = await loadAction(context, asked);
  const { now, doses } = action;
  const from = snoozedAt !== undefined && snoozedAt < now ? snoozedAt : now;
  const until = new Date(
    Math.max(Date.parse(from) + minutes * 60_000, Date.parse(now)),
  ).toISOString();
  const writes: DoseWrite[] = [];
  for (const { dose, state, version } of doses) {
    if (dose.status === "taken" || dose.status === "skipped") continue;
    refuseChanged(dose, version, ["pending", "missed"]);
    refuseTaking(state, now);
    writes.push({ kind: "snooze", dose, until });
  }
  return finish(
    context,
    action,
    writes,
    asked.map(({ id }) => id),
  );
}

function reopened(dose: DoseRecord, now: string): DoseWrite {
  return { kind: "undo", dose, nextNotifyAt: nextNotifyAfterUndo(dose.dueAt, now) };
}

export async function undoDoses(context: DosesContext, asked: DoseVersion[]) {
  const action = await loadAction(context, asked);
  const { now, doses } = action;
  const writes: DoseWrite[] = [];
  for (const { dose, version } of doses) {
    if (dose.status === "pending") continue;
    refuseChanged(dose, version, ["taken", "skipped"]);
    writes.push(dose.source === "as_needed" ? { kind: "remove", dose } : reopened(dose, now));
  }
  return finish(
    context,
    action,
    writes,
    asked.map(({ id }) => id),
  );
}

export interface DoseEdit {
  version: number;
  status?: "taken" | "skipped" | "missed";
  takenAt?: string;
  amount?: number;
}

function editedStatus(dose: DoseRecord, edit: DoseEdit, now: string) {
  const status = edit.status ?? dose.status;
  const fits =
    dose.source === "as_needed"
      ? status === "taken"
      : status !== "missed" || (dose.missedAfter !== null && dose.missedAfter <= now);
  if (!fits || (edit.takenAt !== undefined && status !== "taken")) {
    throw new MedicinesError("invalid_input");
  }
  return status;
}

export async function editDose(
  context: DosesContext,
  doseId: string,
  edit: DoseEdit,
): Promise<DoseChanges> {
  const action = await loadAction(context, [{ id: doseId, version: edit.version }]);
  const { now, doses } = action;
  const [found] = doses;
  if (!found) throw new MedicinesError("dose_not_found");
  const { dose, state } = found;
  if (dose.version !== edit.version) throw new MedicinesError("dose_changed");
  const status = editedStatus(dose, edit, now);
  const amount = edit.amount ?? dose.amount;
  const asked = edit.takenAt ?? dose.takenAt ?? dose.dueAt;
  const takenAt = status === "taken" ? (asked < now ? asked : now) : null;
  const movesDue = dose.source === "as_needed" && takenAt !== null;
  const stock = stockOf(state);
  const ownMovement = stock === null ? 0 : ((await context.doses.movementOf(dose.id)) ?? 0);
  const write: DoseWrite = {
    kind: "edit",
    dose,
    status,
    takenAt,
    amount,
    dueAt: movesDue ? takenAt : dose.dueAt,
    localDue: movesDue ? localDueOf(takenAt, state.timeZone) : dose.localDue,
    movementId: context.newId(),
    quantity: doseMovement(stock === null ? null : stock - ownMovement, amount),
  };
  return finish(context, action, [write], [doseId]);
}

export async function deleteDoses(context: DosesContext, asked: DoseVersion[]) {
  const action = await loadAction(context, asked);
  const { now, doses } = action;
  const writes = doses.flatMap(({ dose, state, version }): DoseWrite[] => {
    if (dose.version !== version) throw new MedicinesError("dose_changed");
    const today = localDateOf(now, state.timeZone);
    if (!context.rules.deleteReopens(dose, today)) return [{ kind: "remove", dose }];
    return dose.status === "taken" || dose.status === "skipped" ? [reopened(dose, now)] : [];
  });
  return finish(
    context,
    action,
    writes,
    asked.map(({ id }) => id),
  );
}

export interface AsNeededInput {
  id: string;
  amount: number;
  takenAt?: string;
}

export async function takeAsNeeded(
  context: DosesContext,
  medicineId: string,
  input: AsNeededInput,
): Promise<DoseChanges> {
  const now = context.now();
  const state = await context.store.medicine(context.accountId, medicineId, dosesSince(now));
  if (!state) throw new MedicinesError("medicine_not_found");
  const owner = await context.doses.doseAccount(input.id);
  if (owner === context.accountId) return changesFor(context, [input.id], [state]);
  if (owner !== undefined) throw new MedicinesError("id_taken");
  if (!state.schedules.some(({ rule }) => rule.kind === "as_needed")) {
    throw new MedicinesError("medicine_not_as_needed");
  }
  refuseTaking(state, now);
  const takenAt = input.takenAt !== undefined && input.takenAt < now ? input.takenAt : now;
  const dose: DoseRecord = {
    id: input.id,
    medicineId,
    scheduleId: null,
    seriesId: null,
    label: null,
    localDue: localDueOf(takenAt, state.timeZone),
    dueAt: takenAt,
    amount: input.amount,
    status: "taken",
    takenAt,
    source: "as_needed",
    missedAfter: null,
    snoozedUntil: null,
    version: 1,
  };
  await context.doses.insertAsNeeded(
    dose,
    context.newId(),
    doseMovement(stockOf(state), input.amount),
    now,
  );
  return changesFor(context, [input.id], await syncDoses(context, [medicineId]));
}
