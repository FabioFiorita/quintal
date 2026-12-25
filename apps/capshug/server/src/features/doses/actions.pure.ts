import type { DoseChanges } from "@capshug/contracts";
import { deleteReopens } from "@capshug/contracts/rules";
import {
  dosesSince,
  medicineOf,
  MedicinesError,
  stockOf,
  type MedicineState,
} from "../medicines/domain.ts";
import { localDateOf, localDueOf } from "../medicines/occurrences.pure.ts";
import { nextNotifyAfterUndo } from "../reminders/notices.pure.ts";
import type { DosesContext, DoseWrite } from "./domain.ts";
import type { DoseRecord } from "./plan.pure.ts";
import { statesOf, syncDoses } from "./planning.pure.ts";
import { doseOf, takingRefused } from "./view.pure.ts";

interface DoseVersion {
  id: string;
  version: number;
}

async function changesFor(
  context: DosesContext,
  doseIds: string[],
  states: MedicineState[],
): Promise<DoseChanges> {
  const now = context.now();
  const records = await context.doses.dosesById(context.accountId, doseIds);
  return {
    doses: records.map((record) => doseOf(record, now)),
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
  appliedBefore: string[] = [],
) {
  if (writes.length === 0)
    return { ...(await changesFor(context, doseIds, action.states)), applied: appliedBefore };
  const applied = await context.doses.resolve(writes, context.now());
  const changes = await changesFor(context, doseIds, await syncDoses(context, action.medicineIds));
  return { ...changes, applied: [...appliedBefore, ...applied] };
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
  const writes: DoseWrite[] = [];
  const takenBefore: string[] = [];
  for (const { dose, state, version } of doses) {
    if (dose.status === "taken") {
      if (dose.takenAt === takenAt && dose.version === version + 1) takenBefore.push(dose.id);
      continue;
    }
    refuseChanged(dose, version, ["pending", "missed"]);
    refuseTaking(state, now);
    const quantity = state.medicine.countsStock ? -dose.amount : 0;
    writes.push({ kind: "take", dose, takenAt: at, movementId: context.newId(), quantity });
  }
  return finish(
    context,
    action,
    writes,
    asked.map(({ id }) => id),
    takenBefore,
  );
}

export async function skipDoses(context: DosesContext, asked: DoseVersion[]) {
  const action = await loadAction(context, asked);
  const { now, doses } = action;
  const writes: DoseWrite[] = [];
  const skippedBefore: string[] = [];
  for (const { dose, state, version } of doses) {
    if (dose.status === "skipped") {
      if (dose.version === version + 1) skippedBefore.push(dose.id);
      continue;
    }
    refuseChanged(dose, version, ["pending", "missed"]);
    refuseTaking(state, now);
    writes.push({ kind: "skip", dose });
  }
  return finish(
    context,
    action,
    writes,
    asked.map(({ id }) => id),
    skippedBefore,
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

interface DoseEdit {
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
  let quantity = doseMovement(stock, amount);
  if (dose.status === "taken" && status === "taken") {
    const previous = (await context.doses.movementOf(dose.id)) ?? 0;
    const delta = amount - dose.amount;
    quantity = Math.min(0, previous + doseMovement(stock, delta));
  }
  const write: DoseWrite = {
    kind: "edit",
    dose,
    status,
    takenAt,
    amount,
    dueAt: movesDue ? takenAt : dose.dueAt,
    localDue: movesDue ? localDueOf(takenAt, state.timeZone) : dose.localDue,
    movementId: context.newId(),
    quantity,
  };
  return finish(context, action, [write], [doseId]);
}

export async function deleteDoses(context: DosesContext, asked: DoseVersion[]) {
  const action = await loadAction(context, asked);
  const { now, doses } = action;
  const writes = doses.flatMap(({ dose, state, version }): DoseWrite[] => {
    if (dose.version !== version) throw new MedicinesError("dose_changed");
    const today = localDateOf(now, state.timeZone);
    if (!deleteReopens(dose, today)) return [{ kind: "remove", dose }];
    return dose.status === "taken" || dose.status === "skipped" ? [reopened(dose, now)] : [];
  });
  return finish(
    context,
    action,
    writes,
    asked.map(({ id }) => id),
  );
}

interface AsNeededInput {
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
    state.medicine.countsStock ? -input.amount : 0,
    now,
  );
  return changesFor(context, [input.id], await syncDoses(context, [medicineId]));
}
