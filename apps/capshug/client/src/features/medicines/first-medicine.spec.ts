import type { CreateMedicine } from "@capshug/contracts";
import { memoryStorage } from "@quintal/onboarding/client";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { createLocalCapshugClient } from "./adapters/local.ts";
import {
  firstMedicineOnDevice,
  madeFirstMedicineQueryOptions,
  makeSavedFirstMedicine,
} from "./first-medicine.ts";
import { peopleKey } from "../people/keys.ts";
import { medicinesKey } from "./keys.ts";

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

function setup() {
  const client = createLocalCapshugClient({
    newId: () => crypto.randomUUID(),
    subscribed: false,
    now: () => "2026-12-08T12:00:00.000Z",
  });
  const device = firstMedicineOnDevice(memoryStorage());
  return { client, device };
}

test("after the first plan, the medicine set up in the first run is made once, from today, and forgotten on the phone", async () => {
  const { client, device } = setup();
  await device.save(losartana);
  client.subscribe();
  const made = await makeSavedFirstMedicine(client, device, "2026-12-08");
  expect(made?.name).toBe("Losartana");
  expect(made?.stock).toBe(30);
  expect(made?.schedules.map(({ startsOn }) => startsOn)).toEqual(["2026-12-08"]);
  expect(await device.saved()).toBeNull();
  expect(await makeSavedFirstMedicine(client, device, "2026-12-08")).toBeUndefined();
  expect(await client.listMedicines()).toHaveLength(1);
});

test("an account that already has a medicine by the same name keeps just that one, and the phone forgets its copy", async () => {
  const { client, device } = setup();
  client.subscribe();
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

test("an archived medicine by the same name stays archived, and the first run's medicine is made beside it", async () => {
  const { client, device } = setup();
  client.subscribe();
  const archived = await client.createMedicine({
    ...losartana,
    id: "00000000-0000-4000-8000-0000000000c1",
    schedules: [{ ...losartana.schedules[0]!, id: "00000000-0000-4000-8000-0000000000c2" }],
  });
  await client.archiveMedicine(archived.id);
  await device.save(losartana);
  const made = await makeSavedFirstMedicine(client, device, "2026-12-08");
  expect(made?.id).toBe(losartana.id);
  expect((await client.listMedicines()).map(({ name, status }) => [name, status])).toEqual([
    ["Losartana", "active"],
    ["Losartana", "archived"],
  ]);
  expect(await device.saved()).toBeNull();
});

const mother = { id: "00000000-0000-4000-8000-0000000000d1", name: "Mom" };

test("the first medicine of someone else is made for that person, added once even when the first try fails", async () => {
  const { client, device } = setup();
  await device.save({ ...losartana, person: mother });
  await expect(makeSavedFirstMedicine(client, device, "2026-12-08")).rejects.toThrow();
  client.subscribe();
  expect((await client.people()).filter(({ isSelf }) => !isSelf)).toEqual([]);
  client.failNext("createMedicine", new TypeError("Network request failed"));
  await expect(makeSavedFirstMedicine(client, device, "2026-12-08")).rejects.toThrow();
  const made = await makeSavedFirstMedicine(client, device, "2026-12-08");
  const people = await client.people();
  expect(people.map(({ name }) => name)).toEqual(["", "Mom"]);
  expect(made?.personId).toBe(people[1]!.id);
  expect(await device.saved()).toBeNull();
});

test("an account that already has that person and takes the same medicine gets it for the person, not a second one", async () => {
  const { client, device } = setup();
  client.subscribe();
  const known = await client.createPerson({
    id: "00000000-0000-4000-8000-0000000000d2",
    name: "mom",
  });
  await client.createMedicine({
    ...losartana,
    id: "00000000-0000-4000-8000-0000000000c1",
    schedules: [{ ...losartana.schedules[0]!, id: "00000000-0000-4000-8000-0000000000c2" }],
  });
  await device.save({ ...losartana, person: mother });
  const made = await makeSavedFirstMedicine(client, device, "2026-12-08");
  expect(made?.personId).toBe(known.id);
  expect(await client.people()).toHaveLength(2);
  expect(await client.listMedicines()).toHaveLength(2);
});

test("before the plan, the medicine stays on the phone and nothing reaches the account", async () => {
  const { client, device } = setup();
  await device.save(losartana);
  await expect(makeSavedFirstMedicine(client, device, "2026-12-08")).rejects.toThrow();
  expect(await device.saved()).toEqual(losartana);
  client.subscribe();
  expect(await client.listMedicines()).toEqual([]);
});

test("a request that fails keeps the medicine on the phone, and the next open makes it once", async () => {
  const { client, device } = setup();
  await device.save(losartana);
  client.subscribe();
  client.failNext("createMedicine", new TypeError("Network request failed"));
  await expect(makeSavedFirstMedicine(client, device, "2026-12-08")).rejects.toThrow(
    "Network request failed",
  );
  expect(await device.saved()).toEqual(losartana);
  expect((await makeSavedFirstMedicine(client, device, "2026-12-09"))?.name).toBe("Losartana");
  expect(await client.listMedicines()).toHaveLength(1);
});

test("an answer lost after the account made the medicine: the next open gets the same medicine back", async () => {
  const { client, device } = setup();
  await device.save(losartana);
  client.subscribe();
  const madeBeforeTheAnswerWasLost = await client.createMedicine(losartana);
  expect((await makeSavedFirstMedicine(client, device, "2026-12-08"))?.id).toBe(
    madeBeforeTheAnswerWasLost.id,
  );
  expect(await device.saved()).toBeNull();
  expect(await client.listMedicines()).toHaveLength(1);
});

test("a medicine that no longer reads is dropped", async () => {
  const storage = memoryStorage();
  await storage.setItem("onboarding.capshug_first_run.medicine", "{ not json");
  expect(await firstMedicineOnDevice(storage).saved()).toBeNull();
});

test("a medicine the account would refuse is refused while it is set up, and the last good copy stays", async () => {
  const { device } = setup();
  await device.save(losartana);
  await expect(device.save({ ...losartana, name: "" })).rejects.toThrow();
  expect(await device.saved()).toEqual(losartana);
});

test("after the plan, the people list read before the medicine was made shows its new person", async () => {
  const { client, device } = setup();
  const queryClient = new QueryClient();
  client.subscribe();
  const people = new QueryObserver(queryClient, {
    queryKey: peopleKey,
    queryFn: () => client.people(),
  });
  const stop = people.subscribe(() => undefined);
  await vi.waitFor(() => expect(people.getCurrentResult().isSuccess).toBe(true));
  await device.save({ ...losartana, person: mother });
  await queryClient.query(
    madeFirstMedicineQueryOptions(client, queryClient, device, "ana", "2026-12-08"),
  );
  expect(people.getCurrentResult().data?.map(({ name }) => name)).toContain("Mom");
  stop();
});

test("after the plan, Today's medicines list shows the made medicine at once", async () => {
  const { client, device } = setup();
  const queryClient = new QueryClient();
  queryClient.setQueryData(medicinesKey, []);
  await device.save(losartana);
  client.subscribe();
  const made = await queryClient.query(
    madeFirstMedicineQueryOptions(client, queryClient, device, "ana", "2026-12-08"),
  );
  expect(made?.name).toBe("Losartana");
  expect(
    queryClient.getQueryData<{ name: string }[]>(medicinesKey)?.map(({ name }) => name),
  ).toEqual(["Losartana"]);
});
