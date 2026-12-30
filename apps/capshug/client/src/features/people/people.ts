import { changeOptions } from "@quintal/api/client";
import type { CreatePerson, UpdatePerson } from "@capshug/contracts";
import { type QueryClient } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { refreshMedicinesAndDays } from "../../refresh.ts";
import { peopleKey, personChange } from "../../keys.ts";

export { personChange };

export interface UpdatePersonVariables {
  readonly personId: string;
  readonly changes: UpdatePerson;
}

export const [, usePeople] = capshug.query(peopleKey, (client, signal) => client.people(signal));

async function refreshPeople(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: peopleKey }),
    refreshMedicinesAndDays(queryClient),
  ]);
}

function personMutationOptions<Variables, Result>(send: (variables: Variables) => Promise<Result>) {
  return changeOptions({
    ...personChange,
    mutationFn: send,
    onSettled: (_result, _error, _variables: Variables, _before, { client: queryClient }) =>
      refreshPeople(queryClient),
  });
}

function createPersonMutationOptions(client: CapshugClient) {
  return personMutationOptions((input: CreatePerson) => client.createPerson(input));
}

function updatePersonMutationOptions(client: CapshugClient) {
  return personMutationOptions(({ personId, changes }: UpdatePersonVariables) =>
    client.updatePerson(personId, changes),
  );
}

function deletePersonMutationOptions(client: CapshugClient) {
  return personMutationOptions((personId: string) => client.deletePerson(personId));
}

export const useCreatePerson = capshug.change(createPersonMutationOptions);

export const useUpdatePerson = capshug.change(updatePersonMutationOptions);

export const useDeletePerson = capshug.change(deletePersonMutationOptions);
