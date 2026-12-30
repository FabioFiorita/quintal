import type { CreateMedicine } from "@capshug/contracts";
import { memoryStorage } from "@quintal/api/client/local";
import { expect, test } from "vitest";
import { firstRunOnDevice } from "../onboarding/flow.ts";
import { makeSavedFirstMedicine } from "./first-medicine.ts";
import { testCapshug } from "../../testing.ts";

const losartana: CreateMedicine = {
  id: "00000000-0000-4000-8000-0000000000b1",
  name: "Losartana",
  form: "pill",
  stock: 30,
  schedules: [
    {
      id: "00000000-0000-4000-8000-0000000000b2",
      kind: "times",
      startsOn: "2026-12-04",
      times: [{ time: "08:00", amount: 1 }],
      every: 1,
      unit: "day",
    },
  ],
};

async function setup() {
  const client = await testCapshug({
    subscribed: false,
    now: () => "2026-12-08T12:00:00.000Z",
  });
  const { firstMedicine } = firstRunOnDevice(memoryStorage());
  return { client, device: firstMedicine };
}

test("after the first plan, the medicine set up in the first run is made once, from today, and forgotten on the phone", async () => {
  const { client, device } = await setup();
  await device.save(losartana);
  await client.subscribe();
  const made = await makeSavedFirstMedicine(client, device, "2026-12-08");
  expect(made?.name).toBe("Losartana");
  expect(made?.stock).toBe(30);
  expect(made?.schedules.map(({ startsOn }) => startsOn)).toEqual(["2026-12-08"]);
  expect(await device.saved()).toBeNull();
  expect(await makeSavedFirstMedicine(client, device, "2026-12-08")).toBeUndefined();
  expect(await client.listMedicines()).toHaveLength(1);
});

test("an account that already has a medicine by the same name keeps just that one, and the phone forgets its copy", async () => {
  const { client, device } = await setup();
  await client.subscribe();
  await client.createMedicine({
    ...losartana,
    id: "00000000-0000-4000-8000-0000000000c1",
    name: "losartana ",
    schedules: [{ ...losartana.schedules[0]!, id: "00000000-0000-4000-8000-0000000000c2" }],
  });
  await device.save(losartana);
  expect(await makeSavedFirstMedicine(client, device, "2026-12-08")).toBeUndefined();
  expect((await client.listMedicines()).map(({ name }) => name)).toEqual(["losartana"]);
  expect(await device.saved()).toBeNull();
});

const mother = { id: "00000000-0000-4000-8000-0000000000d1", name: "Mom" };

test("the first medicine of someone else is made for that person, added once even when the first try fails", async () => {
  const { client, device } = await setup();
  await device.save({ ...losartana, person: mother });
  await expect(makeSavedFirstMedicine(client, device, "2026-12-08")).rejects.toThrow();
  await client.subscribe();
  expect((await client.people()).filter(({ isSelf }) => !isSelf)).toEqual([]);
  client.failNext("createMedicine", new TypeError("Network request failed"));
  await expect(makeSavedFirstMedicine(client, device, "2026-12-08")).rejects.toThrow();
  const made = await makeSavedFirstMedicine(client, device, "2026-12-08");
  const people = await client.people();
  expect(people.map(({ name }) => name)).toEqual(["", "Mom"]);
  expect(made?.personId).toBe(people[1]!.id);
  expect(await device.saved()).toBeNull();
});

test("an account that already has that person and takes the same medicine gets it for the person, not a second one of them", async () => {
  const { client, device } = await setup();
  await client.subscribe();
  const known = await client.createPerson({ id: crypto.randomUUID(), name: "ana maria" });
  await client.createMedicine({
    ...losartana,
    id: "00000000-0000-4000-8000-0000000000c1",
    schedules: [{ ...losartana.schedules[0]!, id: "00000000-0000-4000-8000-0000000000c2" }],
  });
  await device.save({ ...losartana, person: { ...mother, name: "Ana  Maria" } });
  const made = await makeSavedFirstMedicine(client, device, "2026-12-08");
  expect(made?.personId).toBe(known.id);
  expect(await client.people()).toHaveLength(2);
});

test("before the plan, the medicine stays on the phone and nothing reaches the account", async () => {
  const { client, device } = await setup();
  await device.save(losartana);
  await expect(makeSavedFirstMedicine(client, device, "2026-12-08")).rejects.toThrow();
  expect(await device.saved()).toEqual(losartana);
  await client.subscribe();
  expect(await client.listMedicines()).toEqual([]);
});

test("an answer lost after the account made the medicine: the next open gets the same medicine back", async () => {
  const { client, device } = await setup();
  await device.save(losartana);
  await client.subscribe();
  const madeBeforeTheAnswerWasLost = await client.createMedicine(losartana);
  expect((await makeSavedFirstMedicine(client, device, "2026-12-08"))?.id).toBe(
    madeBeforeTheAnswerWasLost.id,
  );
  expect(await device.saved()).toBeNull();
  expect(await client.listMedicines()).toHaveLength(1);
});
