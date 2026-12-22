import type { DosesContext } from "../doses/domain.ts";
import { MedicinesError, personOf, selfPerson, type NamedPerson } from "../medicines/domain.ts";
import { moveToTimeZone } from "../time-zone/domain.ts";

export interface Person {
  id: string;
  name: string;
  isSelf: boolean;
  timeZone: string;
}

function shown({ id, name, isSelf, timeZone }: NamedPerson): Person {
  return { id, name, isSelf, timeZone };
}

export async function listPeople({ store, accountId }: DosesContext): Promise<Person[]> {
  return (await store.people(accountId)).map(shown);
}

async function readPerson(context: DosesContext, personId: string) {
  return shown(await personOf(context, personId));
}

export async function createPerson(
  context: DosesContext,
  input: { id: string; name: string; timeZone?: string },
  phoneTimeZone: string | undefined,
): Promise<Person> {
  const { store, accountId, rules } = context;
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
    rules.limits.peoplePerAccount,
  );
  return readPerson(context, input.id);
}

async function someoneElse(context: DosesContext, personId: string) {
  const person = await personOf(context, personId);
  if (person.isSelf) throw new MedicinesError("invalid_input");
  return person;
}

export async function updatePerson(
  context: DosesContext,
  personId: string,
  changes: { name?: string; timeZone?: string },
): Promise<Person> {
  const person = await someoneElse(context, personId);
  if (changes.name !== undefined) {
    await context.store.renamePerson(personId, changes.name, context.now());
  }
  if (changes.timeZone !== undefined) await moveToTimeZone(context, person, changes.timeZone);
  return readPerson(context, personId);
}

export async function deletePerson(context: DosesContext, personId: string) {
  await someoneElse(context, personId);
  await context.store.deletePerson(personId);
}
