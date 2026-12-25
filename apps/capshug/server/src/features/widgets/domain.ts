import type { WidgetMedicine } from "@capshug/contracts";
import { isRunningLow, runsOut } from "@capshug/contracts/rules";
import { stockUnitOf } from "../medicines/amount.pure.ts";
import { listMedicines, otherNames, type MedicinesContext } from "../medicines/domain.ts";

export async function readWidgetMedicines(context: MedicinesContext): Promise<WidgetMedicine[]> {
  const names = otherNames(await context.store.people(context.accountId));
  return (await listMedicines(context))
    .filter(({ status }) => status !== "archived")
    .map((medicine) => ({
      id: medicine.id,
      name: medicine.name,
      person: names.get(medicine.personId) ?? null,
      paused: medicine.status === "paused",
      asNeeded: medicine.schedules.some(({ kind }) => kind === "as_needed"),
      stock: medicine.stock,
      stockUnit: stockUnitOf(medicine),
      runningLow: isRunningLow(medicine),
      runsOut: runsOut(medicine),
    }));
}
