import { stockUnitOf, type StockUnit } from "../medicines/amount.pure.ts";
import { listMedicines, type MedicinesContext, type RunsOut } from "../medicines/domain.ts";

export interface WidgetMedicine {
  id: string;
  name: string;
  paused: boolean;
  asNeeded: boolean;
  stock: number | null;
  stockUnit: StockUnit;
  runningLow: boolean;
  runsOut: RunsOut | null;
}

export async function readWidgetMedicines(context: MedicinesContext): Promise<WidgetMedicine[]> {
  return (await listMedicines(context))
    .filter(({ status }) => status !== "archived")
    .map((medicine) => ({
      id: medicine.id,
      name: medicine.name,
      paused: medicine.status === "paused",
      asNeeded: medicine.schedules.some(({ kind }) => kind === "as_needed"),
      stock: medicine.stock,
      stockUnit: stockUnitOf(medicine),
      runningLow: context.rules.isRunningLow(medicine),
      runsOut: context.rules.runsOut(medicine),
    }));
}
