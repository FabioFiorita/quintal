import { randomUUID } from "node:crypto";
import { createdVia } from "@capshug/contracts";
import { expect, test } from "vitest";
import { importLegacyDataMutationOptions } from "../imports/import-legacy-data.ts";
import { createLocalCapshugClient } from "./adapters/local.ts";
import {
  archiveMedicineMutationOptions,
  restoreMedicineMutationOptions,
} from "./archive-medicine.ts";
import { setCourseEndMutationOptions } from "./course-end.ts";
import { createMedicineMutationOptions } from "./create-medicine.ts";
import { deleteMedicineMutationOptions } from "./delete-medicine.ts";
import { addedMedicineVia } from "./medicine-added.ts";
import { pauseMedicineMutationOptions, resumeMedicineMutationOptions } from "./pause-medicine.ts";
import { recordStockMutationOptions } from "./record-stock.ts";
import { updateMedicineMutationOptions } from "./update-medicine.ts";

const client = createLocalCapshugClient({ newId: randomUUID });

async function created(via: (typeof createdVia)[number]) {
  return client.createMedicine({
    id: randomUUID(),
    name: "Losartana",
    form: "pill",
    createdVia: via,
    schedules: [{ id: randomUUID(), kind: "as_needed", startsOn: "2026-12-04" }],
  });
}

test("a created medicine counts as added, with the way it was added", async () => {
  const create = createMedicineMutationOptions(client).mutationKey;
  const vias = [];
  for (const via of createdVia) vias.push(addedMedicineVia(create, await created(via)));
  expect(vias).toEqual(["manual", "photo", "text", "voice"]);
});

test("an import, an edit, a pause, an archive or a delete isn't a medicine added", async () => {
  const medicine = await created("manual");
  const others = [
    importLegacyDataMutationOptions,
    updateMedicineMutationOptions,
    setCourseEndMutationOptions,
    recordStockMutationOptions,
    pauseMedicineMutationOptions,
    resumeMedicineMutationOptions,
    archiveMedicineMutationOptions,
    restoreMedicineMutationOptions,
    deleteMedicineMutationOptions,
  ].map((options) => {
    const made = options(client);
    return addedMedicineVia("mutationKey" in made ? made.mutationKey : undefined, medicine);
  });
  expect(others).toEqual(others.map(() => null));
  expect(addedMedicineVia(undefined, medicine)).toBeNull();
});
