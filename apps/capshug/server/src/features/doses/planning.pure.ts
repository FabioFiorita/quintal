import {
  dosesSince,
  planInput,
  planMedicineDoses,
  type MedicineState,
} from "../medicines/domain.ts";
import { todaysMove } from "./plan.pure.ts";
import { isMissedBy } from "./status.pure.ts";

import type { DosesContext, PlanChanges } from "./domain.ts";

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
  const changes = todaysMove(planInput(state, now, now, now), changed);
  if (changes.move.length + changes.insert.length + changes.remove.length === 0) return;
  await context.doses.moveToday(medicineId, changes, now);
}

export function statesOf(states: MedicineState[], medicineIds: string[]) {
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

export async function settledStates(context: DosesContext, since: string, personId?: string) {
  const { store, doses, accountId } = context;
  const now = context.now();
  let states = await store.medicines(accountId, since, personId);
  if (states.some((state) => state.doses.some((dose) => isMissedBy(dose, now)))) {
    await doses.recordMissed(now, { accountId });
    states = await store.medicines(accountId, since, personId);
  }
  const changes = planChanges(states, now);
  if (changes.length === 0) return states;
  await doses.applyPlan(changes, now);
  return store.medicines(accountId, since, personId);
}
