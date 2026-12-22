import {
  createPersonSchema,
  peopleSchema,
  personSchema,
  updatePersonSchema,
  type CreatePerson,
  type UpdatePerson,
} from "@capshug/contracts";
import { createPerson, deletePerson, listPeople, updatePerson } from "@capshug/server/domain";
import { stopIfAborted } from "@quintal/api/client/local";
import type { LocalSession } from "../../medicines/adapters/local.ts";
import { checked, parse } from "../../medicines/adapters/local-validation.ts";

export function localPeople({ begin, context, deviceTimeZone, refusing }: LocalSession) {
  return {
    async people(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("people");
      stopIfAborted(signal);
      return checked(peopleSchema, await listPeople(context));
    },
    async createPerson(input: CreatePerson) {
      await begin("createPerson", "track");
      const person = parse(createPersonSchema, input);
      return checked(
        personSchema,
        await refusing(() => createPerson(context, person, deviceTimeZone())),
      );
    },
    async updatePerson(personId: string, input: UpdatePerson) {
      await begin("updatePerson", "track");
      const changes = parse(updatePersonSchema, input);
      return checked(personSchema, await refusing(() => updatePerson(context, personId, changes)));
    },
    async deletePerson(personId: string) {
      await begin("deletePerson", "track");
      await refusing(() => deletePerson(context, personId));
    },
  };
}
