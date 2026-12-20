import {
  createMedicineSchema,
  scheduleErrorCodes,
  type CreateMedicine,
  type Medicine,
} from "@capshug/contracts";
import { startCachedChange } from "@quintal/api/client";
import { keptOnDevice, type DeviceStorage, type KeptOnDevice } from "@quintal/onboarding/client";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { CapshugApiError } from "../../errors.ts";
import { placeMedicines, refreshMedicinesAndDays } from "./keys.ts";

export type FirstMedicineOnDevice = KeptOnDevice<CreateMedicine>;

export function firstMedicineOnDevice(storage: DeviceStorage): FirstMedicineOnDevice {
  return keptOnDevice(storage, "onboarding.capshug_first_run.medicine", createMedicineSchema);
}

function startingFrom(input: CreateMedicine, today: string): CreateMedicine {
  return {
    ...input,
    schedules: input.schedules.map((schedule) =>
      schedule.startsOn < today ? { ...schedule, startsOn: today } : schedule,
    ),
  };
}

const neverMade = new Set<string>([
  "invalid_input",
  "medicine_limit_reached",
  "course_end_needs_stock",
  ...scheduleErrorCodes,
]);

const nameKey = (name: string) => name.trim().toLocaleLowerCase();

export async function makeSavedFirstMedicine(
  client: CapshugClient,
  device: FirstMedicineOnDevice,
  today: string,
): Promise<Medicine | undefined> {
  const saved = await device.saved();
  if (saved === null) return undefined;
  const medicines = await client.listMedicines();
  const sameName = medicines.find(
    ({ name, status }) => status !== "archived" && nameKey(name) === nameKey(saved.name),
  );
  if (sameName) {
    await device.forget();
    return sameName.id === saved.id ? sameName : undefined;
  }
  try {
    const medicine = await client.createMedicine(startingFrom(saved, today));
    await device.forget();
    return medicine;
  } catch (error) {
    if (error instanceof CapshugApiError && error.body.error === "id_taken") {
      await device.forget();
      return undefined;
    }
    if (error instanceof CapshugApiError && neverMade.has(error.body.error)) await device.forget();
    throw error;
  }
}

export function madeFirstMedicineQueryOptions(
  client: CapshugClient,
  queryClient: QueryClient,
  device: FirstMedicineOnDevice,
  accountId: string,
  today: string,
  onMade?: (medicine: Medicine) => void,
) {
  return queryOptions({
    queryKey: ["capshug", "first-medicine", accountId],
    queryFn: async () => {
      const started = startCachedChange(queryClient);
      const medicine = await makeSavedFirstMedicine(client, device, today);
      if (medicine === undefined) return null;
      placeMedicines(queryClient, started, [medicine]);
      void refreshMedicinesAndDays(queryClient);
      onMade?.(medicine);
      return medicine;
    },
    staleTime: Infinity,
    retry: false,
  });
}
