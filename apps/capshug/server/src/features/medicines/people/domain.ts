import type { CreatePerson, Person } from "@capshug/contracts";
import type { DosesContext } from "../doses/domain.ts";
import { MedicinesError, personOf, selfPerson, type NamedPerson } from "../domain.ts";

function shown({ id, name, isSelf, timeZone }: NamedPerson): Person {
  return { id, name, isSelf, timeZone };
}

export async function listPeople({ store, accountId }: DosesContext): Promise<Person[]> {
  return (await store.people(accountId)).map(shown);
}

export async function readPerson(context: DosesContext, personId: string) {
  return shown(await personOf(context, personId));
}

export async function createPerson(
  context: DosesContext,
  input: CreatePerson,
  phoneTimeZone: string | undefined,
): Promise<Person> {
  const { store, accountId, limits } = context;
  const owner = await store.personAccount(input.id);
  if (owner === accountId) return readPerson(context, input.id);
  if (owner !== undefined) throw new MedicinesError("id_taken");
  const self = await selfPerson(context, phoneTimeZone);
  await store.insertPerson(
    {
      id: input.id,
      accountId,
      name: input.name,
      isSelf: false,
      timeZone: input.timeZone ?? self.timeZone,
    },
    context.now(),
    limits.peoplePerAccount,
  );
  return readPerson(context, input.id);
}

export async function someoneElse(context: DosesContext, personId: string) {
  const person = await personOf(context, personId);
  if (person.isSelf) throw new MedicinesError("invalid_input");
  return person;
}

export async function deletePerson(context: DosesContext, personId: string) {
  await someoneElse(context, personId);
  await context.store.deletePerson(personId);
}
