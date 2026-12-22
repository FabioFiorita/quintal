import type { ScheduleInput } from "@capshug/contracts";
import { describe, expect } from "vitest";
import type { CapshugClient } from "../../../client.ts";
import {
  clientTest,
  daily,
  saoPaulo,
  type FreshClient,
} from "../../medicines/adapters/client-testing.ts";
import { rejectsWith } from "../../medicines/adapters/rejects-with.ts";

const lisbon = "Europe/Lisbon";
const unknownId = "00000000-0000-4000-9000-000000000000";

function addPerson(client: CapshugClient, name = "Mãe", timeZone?: string) {
  return client.createPerson({ id: client.newId(), name, timeZone });
}

function addMedicine(
  client: CapshugClient,
  name: string,
  personId?: string,
  schedule: ScheduleInput = daily(client.newId(), ["20:00"]),
) {
  return client.createMedicine({
    id: client.newId(),
    personId,
    name,
    form: "pill",
    stock: 30,
    schedules: [schedule],
  });
}

async function firstDue(client: CapshugClient, date: string) {
  return (await client.day(date)).groups.map(({ dueAt }) => dueAt);
}

export function testCapshugPeople(name: string, freshClient: FreshClient) {
  describe(name, () => {
    const test = clientTest(freshClient);

    test("PPL-2: a person is added after the account holder, in their time zone unless told otherwise", async ({
      client,
    }) => {
      expect(await client.people()).toEqual([]);
      const mother = await addPerson(client, "  Mãe ");
      const son = await addPerson(client, "Pedro", lisbon);
      expect(mother).toEqual({ id: mother.id, name: "Mãe", isSelf: false, timeZone: saoPaulo });
      expect(son.timeZone).toBe(lisbon);
      expect(await client.people()).toEqual([
        { id: expect.any(String), name: "", isSelf: true, timeZone: saoPaulo },
        mother,
        son,
      ]);
    });

    test("PPL-2: sending the same person twice adds them once, and a sixth person is refused", async ({
      client,
    }) => {
      const input = { id: client.newId(), name: "Mãe" };
      const mother = await client.createPerson(input);
      expect(await client.createPerson({ ...input, name: "Other" })).toEqual(mother);
      for (const other of ["Pai", "Pedro", "Lia"]) await addPerson(client, other);
      expect(await client.people()).toHaveLength(5);
      await rejectsWith(addPerson(client, "Rui"), 409, "person_limit_reached");
      expect(await client.people()).toHaveLength(5);
    });

    test("PPL-2: a medicine belongs to the person chosen, and to the account holder when none is", async ({
      client,
    }) => {
      const mother = await addPerson(client);
      const hers = await addMedicine(client, "Losartana", mother.id);
      const own = await addMedicine(client, "Omeprazol");
      const [self] = await client.people();
      expect(hers.personId).toBe(mother.id);
      expect(own.personId).toBe(self?.id);
      await rejectsWith(addMedicine(client, "Dipirona", unknownId), 404, "person_not_found");
      expect(await client.listMedicines()).toHaveLength(2);
    });

    test("PPL-2: moving a medicine keeps its doses and stock and follows the new person's clock", async ({
      client,
    }) => {
      const son = await addPerson(client, "Pedro", lisbon);
      const made = await addMedicine(client, "Losartana");
      const [dose] = (await client.day("2026-12-04")).groups[0]?.doses ?? [];
      expect(dose?.dueAt).toBe("2026-12-04T23:00:00.000Z");
      const moved = await client.updateMedicine(made.id, { version: 1, personId: son.id });
      expect(moved).toMatchObject({ personId: son.id, stock: 30, version: 2 });
      expect(moved.nextDoseAt).toBe("2026-12-04T20:00:00.000Z");
      const [after] = (await client.day("2026-12-04")).groups[0]?.doses ?? [];
      expect(after).toMatchObject({ id: dose?.id, dueAt: "2026-12-04T20:00:00.000Z" });
      await rejectsWith(
        client.updateMedicine(made.id, { version: 2, personId: unknownId }),
        404,
        "person_not_found",
      );
    });

    test("PPL-2: another person's time zone moves only their doses", async ({ client }) => {
      const mother = await addPerson(client);
      await addMedicine(client, "Losartana", mother.id);
      await addMedicine(client, "Omeprazol");
      expect(await firstDue(client, "2026-12-05")).toEqual(["2026-12-05T23:00:00.000Z"]);
      const moved = await client.updatePerson(mother.id, { name: "Mamãe", timeZone: lisbon });
      expect(moved).toEqual({ ...mother, name: "Mamãe", timeZone: lisbon });
      expect(await firstDue(client, "2026-12-05")).toEqual([
        "2026-12-05T20:00:00.000Z",
        "2026-12-05T23:00:00.000Z",
      ]);
    });

    test("PPL-2: when the phone travels, only the account holder's doses follow", async ({
      client,
    }) => {
      const mother = await addPerson(client);
      await addMedicine(client, "Losartana", mother.id);
      await addMedicine(client, "Omeprazol");
      await client.followTimeZone({ timeZone: lisbon });
      expect((await client.people()).map(({ timeZone }) => timeZone)).toEqual([lisbon, saoPaulo]);
      const byName = new Map(
        (await client.listMedicines()).map(({ name: medicine, nextDoseAt }) => [
          medicine,
          nextDoseAt,
        ]),
      );
      expect(byName.get("Omeprazol")).toBe("2026-12-04T20:00:00.000Z");
      expect(byName.get("Losartana")).toBe("2026-12-04T23:00:00.000Z");
    });

    test("PPL-2: deleting a person deletes their medicines and leaves everyone else's", async ({
      client,
    }) => {
      const mother = await addPerson(client);
      await addMedicine(client, "Losartana", mother.id);
      const own = await addMedicine(client, "Omeprazol");
      await client.deletePerson(mother.id);
      expect((await client.people()).map(({ isSelf }) => isSelf)).toEqual([true]);
      expect((await client.listMedicines()).map(({ id }) => id)).toEqual([own.id]);
      const day = await client.day("2026-12-04");
      expect(day.groups.flatMap(({ doses }) => doses.map(({ medicineId }) => medicineId))).toEqual([
        own.id,
      ]);
      await rejectsWith(client.deletePerson(mother.id), 404, "person_not_found");
    });

    test("PPL-2: the account holder can't be renamed or deleted", async ({ client }) => {
      await addMedicine(client, "Omeprazol");
      const [self] = await client.people();
      const id = self?.id ?? "";
      await rejectsWith(client.deletePerson(id), 400, "invalid_input");
      await rejectsWith(client.updatePerson(id, { name: "Ana" }), 400, "invalid_input");
      expect(await client.listMedicines()).toHaveLength(1);
    });
  });
}
