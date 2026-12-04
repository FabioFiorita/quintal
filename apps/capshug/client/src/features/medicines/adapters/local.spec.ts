import { expect, test } from "vitest";
import { createLocalCapshugClient } from "./local.ts";
import { asNeeded, testCapshugMedicines } from "./testing.ts";

testCapshugMedicines("in-memory client", createLocalCapshugClient);

test("a held call has no effect until released", async () => {
  const client = createLocalCapshugClient();
  const release = client.holdNext("createMedicine");
  const creation = client.createMedicine({
    id: client.newId(),
    name: "Dipirona",
    form: "pill",
    schedules: [asNeeded(client.newId())],
  });
  expect(await client.listMedicines()).toEqual([]);
  release();
  expect(await client.listMedicines()).toEqual([await creation]);
});

test("fails exactly the next call to the selected operation", async () => {
  const client = createLocalCapshugClient();
  const error = new Error("Medicines unavailable");
  client.failNext("listMedicines", error);
  await expect(client.listMedicines()).rejects.toBe(error);
  expect(await client.listMedicines()).toEqual([]);
});
