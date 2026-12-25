import {
  createMedicineSchema,
  createPersonSchema,
  scheduleErrorCodes,
  type CreateMedicine,
  type CreatePerson,
  type Medicine,
} from "@capshug/contracts";
import { startCachedChange } from "@quintal/api/client";
import { keptOnDevice, type DeviceStorage, type KeptOnDevice } from "@quintal/onboarding/client";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { CapshugApiError } from "../../product.ts";
import { peopleKey } from "../people/keys.ts";
import { placeMedicines, refreshMedicinesAndDays } from "./keys.ts";

const firstMedicineSchema = createMedicineSchema.safeExtend({
  person: createPersonSchema.optional(),
});

export type FirstMedicine = CreateMedicine & { person?: CreatePerson | undefined };

export type FirstMedicineOnDevice = KeptOnDevice<FirstMedicine>;

export function firstMedicineOnDevice(storage: DeviceStorage): FirstMedicineOnDevice {
  return keptOnDevice(storage, "onboarding.capshug_first_run.medicine", firstMedicineSchema);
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
  "person_limit_reached",
  "course_end_needs_stock",
  ...scheduleErrorCodes,
]);

const isNeverMade = (error: unknown): error is CapshugApiError =>
  error instanceof CapshugApiError && neverMade.has(error.body.error);

const nameKey = (name: string) => name.trim().toLocaleLowerCase();

async function ownerOf(client: CapshugClient, person: CreatePerson | undefined) {
  const people = await client.people();
  if (!person) return people.find(({ isSelf }) => isSelf)?.id;
  const known = people.find(
    ({ isSelf, name }) => !isSelf && nameKey(name) === nameKey(person.name),
  );
  return (known ?? (await client.createPerson(person))).id;
}

export async function makeSavedFirstMedicine(
  client: CapshugClient,
  device: FirstMedicineOnDevice,
  today: string,
): Promise<Medicine | undefined> {
  const saved = await device.saved();
  if (saved === null) return undefined;
  const { person, ...input } = saved;
  try {
    const personId = await ownerOf(client, person);
    const sameName = (await client.listMedicines()).find(
      (medicine) =>
        medicine.personId === personId &&
        medicine.status !== "archived" &&
        nameKey(medicine.name) === nameKey(input.name),
    );
    if (sameName) {
      await device.forget();
      return sameName.id === input.id ? sameName : undefined;
    }
    const medicine = await client.createMedicine({
      ...startingFrom(input, today),
      ...(person ? { personId } : {}),
    });
    await device.forget();
    return medicine;
  } catch (error) {
    if (error instanceof CapshugApiError && error.body.error === "id_taken") {
      await device.forget();
      return undefined;
    }
    if (isNeverMade(error)) await device.forget();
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
  onRefused?: (error: CapshugApiError) => void,
) {
  return queryOptions({
    queryKey: ["capshug", "first-medicine", accountId],
    queryFn: async () => {
      const started = startCachedChange(queryClient);
      const medicine = await makeSavedFirstMedicine(client, device, today).catch(
        (error: unknown) => {
          if (isNeverMade(error)) onRefused?.(error);
          throw error;
        },
      );
      await queryClient.invalidateQueries({ queryKey: peopleKey });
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
