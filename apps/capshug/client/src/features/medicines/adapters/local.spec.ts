import { isTransient } from "@quintal/api/client";
import { expect, test } from "vitest";
import { CapshugContractError } from "../../../errors.ts";
import { createLocalCapshugClient } from "./local.ts";
import { asNeeded, testCapshugMedicines } from "./testing.ts";

const newId = () => crypto.randomUUID();

testCapshugMedicines("in-memory client", createLocalCapshugClient);

test("a held call has no effect until released", async () => {
  const client = createLocalCapshugClient({ newId });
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
  const client = createLocalCapshugClient({ newId });
  const error = new Error("Medicines unavailable");
  client.failNext("listMedicines", error);
  await expect(client.listMedicines()).rejects.toBe(error);
  expect(await client.listMedicines()).toEqual([]);
});

test("dose actions fail at once instead of retrying, because this client doesn't plan doses", async () => {
  const client = createLocalCapshugClient({ newId });
  const taking = client.takeDoses({
    doses: [{ id: newId(), version: 1 }],
    takenAt: "2026-12-04T11:00:00.000Z",
  });
  await expect(taking).rejects.toBeInstanceOf(CapshugContractError);
  expect(isTransient(await taking.catch((error: unknown) => error))).toBe(false);
});
