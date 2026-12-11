import { listMedicines, type MedicinesContext, type RunsOut } from "../medicines/domain.ts";

export interface WidgetMedicine {
  id: string;
  name: string;
  paused: boolean;
  stock: number | null;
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
      stock: medicine.stock,
      runningLow: context.rules.isRunningLow(medicine),
      runsOut: context.rules.runsOut(medicine),
    }));
}
