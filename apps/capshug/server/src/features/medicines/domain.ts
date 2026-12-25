import { toThousandths } from "@quintal/api/contracts/rules";
import type {
  CourseEnd,
  CreateMedicine,
  DoseUnit,
  EditRefill,
  Medicine,
  MedicineForm,
  MedicineInfo,
  Refill,
  StockMovementInput,
  UpdateMedicine,
} from "@capshug/contracts";
import { inListOrder, newMedicineDefaults, unitFits, unitForForm } from "@capshug/contracts/rules";
import type { MedicineCatalog } from "../../integrations/catalog/catalog.pure.ts";
import { dayNumber, localDay } from "./occurrences.pure.ts";

import {
  type MedicineRecord,
  type StockMovement,
  MedicinesError,
  type MedicineStore,
  type MedicinesContext,
  dosesSince,
  reviseSchedules,
  courseEndIn,
  doseMoves,
  pauseInForce,
  stockOf,
  boxSizeStartingAt,
  adjustment,
  medicineOf,
} from "./medicine.pure.ts";

export * from "./medicine.pure.ts";

function refuseSchedulesAfterEnd(
  timeZone: string,
  schedules: { startsOn: string }[],
  courseEndsAt: string | null,
) {
  if (courseEndsAt === null) return;
  const lastDay = localDay(new Date(Date.parse(courseEndsAt) - 1).toISOString(), timeZone);
  if (schedules.some(({ startsOn }) => dayNumber(startsOn) > lastDay)) {
    throw new MedicinesError("schedule_starts_after_course_end");
  }
}

async function refuseSeriesOfOtherMedicines(
  context: MedicinesContext,
  medicineId: string,
  seriesIds: string[],
) {
  const owners = await context.store.seriesMedicines(seriesIds);
  if ([...owners.values()].some((owner) => owner !== medicineId)) {
    throw new MedicinesError("id_taken");
  }
}

async function ownedMedicine(context: MedicinesContext, medicineId: string) {
  const state = await context.store.medicine(
    context.accountId,
    medicineId,
    dosesSince(context.now()),
  );
  if (!state) throw new MedicinesError("medicine_not_found");
  return state;
}

async function answer(context: MedicinesContext, medicineId: string) {
  return medicineOf(await ownedMedicine(context, medicineId), context.now());
}

async function synced(context: MedicinesContext, medicineId: string) {
  const [state] = await context.syncDoses([medicineId]);
  if (!state) throw new MedicinesError("medicine_not_found");
  return medicineOf(state, context.now());
}

export interface SelfPersonContext {
  store: Pick<MedicineStore, "selfPerson" | "insertSelfPerson">;
  accountId: string;
  now(): string;
  newId(): string;
}

export async function selfPerson(context: SelfPersonContext, timeZone: string | undefined) {
  const { store, accountId } = context;
  const existing = await store.selfPerson(accountId);
  if (existing) return existing;
  if (timeZone === undefined) throw new MedicinesError("time_zone_required");
  await store.insertSelfPerson({ id: context.newId(), accountId, timeZone }, context.now());
  const made = await store.selfPerson(accountId);
  if (!made) throw new MedicinesError("time_zone_required");
  return made;
}

export async function personOf(
  context: Pick<MedicinesContext, "store" | "accountId">,
  personId: string,
) {
  const people = await context.store.people(context.accountId);
  const person = people.find(({ id }) => id === personId);
  if (!person) throw new MedicinesError("person_not_found");
  return person;
}

export function otherNames(people: readonly { id: string; name: string; isSelf: boolean }[]) {
  return new Map(people.filter(({ isSelf }) => !isSelf).map(({ id, name }) => [id, name]));
}

export async function personAsked(
  context: Pick<MedicinesContext, "store" | "accountId">,
  personId: string | undefined,
) {
  return personId === undefined
    ? context.store.selfPerson(context.accountId)
    : personOf(context, personId);
}

export async function listMedicines(context: MedicinesContext) {
  const now = context.now();
  const states = await context.store.medicines(context.accountId, dosesSince(now));
  return inListOrder(states.map((state) => medicineOf(state, now)));
}

function unitFor(form: MedicineForm, sent?: DoseUnit, kept?: DoseUnit) {
  if (sent === undefined) return unitForForm(form, kept);
  if (!unitFits(form, sent)) throw new MedicinesError("invalid_input");
  return sent;
}

async function personTaking(
  context: MedicinesContext,
  personId: string | undefined,
  timeZone: string | undefined,
) {
  return personId === undefined ? selfPerson(context, timeZone) : personOf(context, personId);
}

export async function createMedicine(
  context: MedicinesContext,
  input: CreateMedicine,
  timeZone: string | undefined,
): Promise<Medicine> {
  const { store, limits, accountId } = context;
  const owner = await store.medicineAccount(input.id);
  if (owner === accountId) return answer(context, input.id);
  if (owner !== undefined) throw new MedicinesError("id_taken");
  await refuseSeriesOfOtherMedicines(
    context,
    input.id,
    input.schedules.map(({ id }) => id),
  );
  const person = await personTaking(context, input.personId, timeZone);
  if ((await store.countMedicines(accountId)) >= limits.medicinesPerAccount) {
    throw new MedicinesError("medicine_limit_reached");
  }
  const stock = input.stock ?? null;
  const courseEndsAt = input.courseEndsAt ?? null;
  const courseEndsAtStock = input.courseEndsAtStock ?? null;
  if (courseEndsAtStock !== null && stock === null) {
    throw new MedicinesError("course_end_needs_stock");
  }
  refuseSchedulesAfterEnd(person.timeZone, input.schedules, courseEndsAt);
  const now = context.now();
  const medicine: MedicineRecord = {
    id: input.id,
    personId: person.id,
    name: input.name,
    activeIngredient: input.activeIngredient ?? null,
    strength: input.strength ?? null,
    form: input.form,
    unit: unitFor(input.form, input.unit),
    color: input.color ?? newMedicineDefaults.color,
    notes: input.notes ?? "",
    status: "active",
    alert: input.alert ?? newMedicineDefaults.alert,
    lowStockDays: input.lowStockDays ?? newMedicineDefaults.lowStockDays,
    countsStock: stock !== null,
    boxSize: input.boxSize ?? boxSizeStartingAt(stock),
    courseEndsAt,
    courseEndsAtStock,
    catalogCode: input.catalogCode ?? null,
    createdVia: input.createdVia ?? newMedicineDefaults.createdVia,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  const { started } = reviseSchedules([], input.schedules, now, () => context.newId());
  const firstStock =
    stock !== null && stock > 0
      ? {
          id: context.newId(),
          kind: "adjust" as const,
          quantity: stock,
          priceCents: null,
          currency: null,
          occurredAt: now,
        }
      : null;
  await store.insertMedicine(medicine, started, firstStock, context.medicineLimit);
  return synced(context, medicine.id);
}

export async function updateMedicine(
  context: MedicinesContext,
  medicineId: string,
  changes: UpdateMedicine,
): Promise<Medicine> {
  const state = await ownedMedicine(context, medicineId);
  const { medicine } = state;
  if (changes.version !== medicine.version) throw new MedicinesError("medicine_changed");
  const now = context.now();
  const { id: personId, timeZone } =
    changes.personId === undefined || changes.personId === medicine.personId
      ? { id: medicine.personId, timeZone: state.timeZone }
      : await personOf(context, changes.personId);
  const courseEndsAt = courseEndIn(state, timeZone, now);
  const revisions = changes.schedules
    ? reviseSchedules(state.schedules, changes.schedules, now, () => context.newId())
    : { ended: [], relabeled: [], started: [] };
  if (changes.schedules) {
    await refuseSeriesOfOtherMedicines(
      context,
      medicineId,
      changes.schedules.map(({ id }) => id),
    );
    refuseSchedulesAfterEnd(timeZone, changes.schedules, courseEndsAt);
  }
  const form = changes.form ?? medicine.form;
  const next: MedicineRecord = {
    ...medicine,
    personId,
    courseEndsAt,
    name: changes.name ?? medicine.name,
    activeIngredient:
      changes.activeIngredient === undefined ? medicine.activeIngredient : changes.activeIngredient,
    strength: changes.strength === undefined ? medicine.strength : changes.strength,
    form,
    unit: unitFor(form, changes.unit, medicine.unit),
    color: changes.color ?? medicine.color,
    notes: changes.notes ?? medicine.notes,
    alert: changes.alert ?? medicine.alert,
    lowStockDays: changes.lowStockDays ?? medicine.lowStockDays,
    catalogCode: changes.catalogCode === undefined ? medicine.catalogCode : changes.catalogCode,
    boxSize: changes.boxSize === undefined ? medicine.boxSize : changes.boxSize,
    version: medicine.version + 1,
    updatedAt: now,
  };
  const moves = timeZone === state.timeZone ? [] : doseMoves(state, timeZone, now);
  await context.store.updateMedicine(next, revisions, now, moves);
  const retimed = revisions.started
    .map(({ seriesId }) => seriesId)
    .filter((seriesId) => state.schedules.some((revision) => revision.seriesId === seriesId));
  if (retimed.length > 0) await context.moveTodaysDoses(medicineId, retimed);
  return synced(context, medicineId);
}

export async function pauseMedicine(
  context: MedicinesContext,
  medicineId: string,
  until: string | null,
): Promise<Medicine> {
  const state = await ownedMedicine(context, medicineId);
  if (state.medicine.status === "archived") throw new MedicinesError("medicine_archived");
  const now = context.now();
  if (until !== null && until <= now) throw new MedicinesError("pause_end_passed");
  const current = pauseInForce(state.pauses[0] ?? null, now);
  const pause = current
    ? { ...current, endsAt: until }
    : { id: context.newId(), startsAt: now, endsAt: until };
  await context.store.savePause(medicineId, pause, now);
  return synced(context, medicineId);
}

export async function resumeMedicine(context: MedicinesContext, medicineId: string) {
  const state = await ownedMedicine(context, medicineId);
  if (state.medicine.status === "archived") throw new MedicinesError("medicine_archived");
  const now = context.now();
  await context.store.activate(medicineId, "resume", now);
  return synced(context, medicineId);
}

export async function archiveMedicine(context: MedicinesContext, medicineId: string) {
  const state = await ownedMedicine(context, medicineId);
  if (state.medicine.status === "archived") return medicineOf(state, context.now());
  const now = context.now();
  await context.store.archive(
    medicineId,
    { id: context.newId(), startsAt: now, endsAt: null },
    now,
  );
  return synced(context, medicineId);
}

export async function restoreMedicine(context: MedicinesContext, medicineId: string) {
  const state = await ownedMedicine(context, medicineId);
  if (state.medicine.status !== "archived") return medicineOf(state, context.now());
  const now = context.now();
  await context.store.activate(medicineId, "restore", now, context.medicineLimit);
  return synced(context, medicineId);
}

export async function setCourseEnd(
  context: MedicinesContext,
  medicineId: string,
  { expected, ...end }: CourseEnd,
): Promise<Medicine> {
  const state = await ownedMedicine(context, medicineId);
  if (
    expected &&
    (expected.courseEndsAt !== state.medicine.courseEndsAt ||
      expected.courseEndsAtStock !== state.medicine.courseEndsAtStock)
  )
    throw new MedicinesError("medicine_changed");
  if (end.courseEndsAtStock !== null && !state.medicine.countsStock) {
    throw new MedicinesError("course_end_needs_stock");
  }
  refuseSchedulesAfterEnd(
    state.timeZone,
    state.schedules.map(({ rule }) => rule),
    end.courseEndsAt,
  );
  await context.store.setCourseEnd(medicineId, end, context.now(), expected);
  return synced(context, medicineId);
}

export async function recordStock(
  context: MedicinesContext,
  medicineId: string,
  input: StockMovementInput,
): Promise<Medicine> {
  const state = await ownedMedicine(context, medicineId);
  const recordedOn = await context.store.movementMedicine(input.id);
  if (recordedOn === medicineId) return medicineOf(state, context.now());
  if (recordedOn !== undefined) throw new MedicinesError("id_taken");
  const now = context.now();
  const expectedStock = input.kind === "adjust" ? input.expectedStock : undefined;
  if (expectedStock !== undefined && expectedStock !== stockOf(state))
    throw new MedicinesError("medicine_changed");
  const movement: StockMovement =
    input.kind === "refill"
      ? {
          id: input.id,
          kind: "refill",
          quantity: input.quantity,
          priceCents: input.priceCents ?? null,
          currency: input.currency ?? null,
          occurredAt: input.occurredAt ?? now,
        }
      : {
          id: input.id,
          kind: "adjust",
          quantity: adjustment(stockOf(state), input.count),
          priceCents: null,
          currency: null,
          occurredAt: input.occurredAt ?? now,
        };
  const boxSize =
    state.medicine.boxSize ?? boxSizeStartingAt((stockOf(state) ?? 0) + movement.quantity);
  await context.store.insertMovement(medicineId, movement, boxSize, now, expectedStock);
  return synced(context, medicineId);
}

async function ownedRefill(context: MedicinesContext, refillId: string) {
  const refill = await context.store.refill(context.accountId, refillId);
  if (!refill) throw new MedicinesError("refill_not_found");
  return refill;
}

async function correctionToZero(
  context: MedicinesContext,
  refill: Refill,
  quantity: number,
): Promise<StockMovement | null> {
  const state = await ownedMedicine(context, refill.medicineId);
  const stock = stockOf(state);
  if (stock === null) return null;
  const shortfall = refill.quantity - quantity - stock;
  if (shortfall <= 0) return null;
  return {
    id: context.newId(),
    kind: "adjust",
    quantity: toThousandths(shortfall),
    priceCents: null,
    currency: null,
    occurredAt: context.now(),
  };
}

export async function editRefill(
  context: MedicinesContext,
  refillId: string,
  changes: EditRefill,
): Promise<Medicine> {
  const refill = await ownedRefill(context, refillId);
  if (changes.expectedQuantity !== undefined && changes.expectedQuantity !== refill.quantity)
    throw new MedicinesError("medicine_changed");
  const quantity = changes.quantity ?? refill.quantity;
  await context.store.updateRefill(
    {
      ...refill,
      quantity,
      priceCents: changes.priceCents === undefined ? refill.priceCents : changes.priceCents,
      currency: changes.currency === undefined ? refill.currency : changes.currency,
      occurredAt: changes.occurredAt ?? refill.occurredAt,
    },
    await correctionToZero(context, refill, quantity),
    refill,
  );
  return synced(context, refill.medicineId);
}

export async function deleteRefill(context: MedicinesContext, refillId: string) {
  const refill = await ownedRefill(context, refillId);
  await context.store.deleteRefill(refill, await correctionToZero(context, refill, 0));
  return synced(context, refill.medicineId);
}

export async function deleteMedicine(context: MedicinesContext, medicineId: string) {
  await ownedMedicine(context, medicineId);
  await context.store.deleteMedicine(medicineId);
}

interface DraftToMatch extends Omit<MedicineInfo, "leafletUrl"> {
  name: string | null;
  strength: string | null;
  form?: string | null;
}

export async function matchCatalog<Draft extends DraftToMatch>(
  catalog: MedicineCatalog,
  drafts: readonly Draft[],
  region?: string,
): Promise<Draft[]> {
  return Promise.all(
    drafts.map(async (draft) => {
      if (draft.name === null) return draft;
      const found = await catalog.match(draft.name, region, draft.strength, draft.form);
      return found
        ? { ...draft, activeIngredient: found.activeIngredient, catalogCode: found.catalogCode }
        : draft;
    }),
  );
}

export interface CatalogFits {
  readonly nameLength: number;
  readonly ingredientLength: number;
}

export async function suggestCatalogMedicines(
  catalog: MedicineCatalog,
  typed: string,
  fits: CatalogFits,
  region?: string,
) {
  const found = await catalog.suggest(typed, region);
  return {
    medicines: found
      .filter(({ name }) => name.length <= fits.nameLength)
      .map(({ name, activeIngredient, catalogCode }) => ({
        name,
        activeIngredient:
          activeIngredient === "" || activeIngredient.length > fits.ingredientLength
            ? null
            : activeIngredient,
        catalogCode,
      })),
  };
}

export async function readMedicineInfo(
  context: MedicinesContext,
  catalog: MedicineCatalog,
  medicineId: string,
): Promise<MedicineInfo> {
  const { medicine } = await ownedMedicine(context, medicineId);
  const leaflet =
    medicine.catalogCode === null ? null : await catalog.leaflet(medicine.catalogCode);
  return {
    activeIngredient: medicine.activeIngredient ?? leaflet?.activeIngredient ?? null,
    catalogCode: medicine.catalogCode,
    leafletUrl: leaflet?.leafletUrl ?? null,
  };
}
