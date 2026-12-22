import type { CreatePerson, UpdatePerson } from "@capshug/contracts";
import {
  mutationOptions,
  queryOptions,
  useMutation,
  useQuery,
  type QueryClient,
} from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { refreshMedicinesAndDays } from "../medicines/keys.ts";
import { peopleKey, personChange } from "./keys.ts";

export { personChange };

export interface UpdatePersonVariables {
  readonly personId: string;
  readonly changes: UpdatePerson;
}

export function peopleQueryOptions(client: CapshugClient) {
  return queryOptions({
    queryKey: peopleKey,
    queryFn: ({ signal }) => client.people(signal),
  });
}

export function usePeople() {
  return useQuery(peopleQueryOptions(useCapshugClient()));
}

async function refreshPeople(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: peopleKey }),
    refreshMedicinesAndDays(queryClient),
  ]);
}

function personMutationOptions<Variables, Result>(send: (variables: Variables) => Promise<Result>) {
  return mutationOptions({
    ...personChange,
    mutationFn: send,
    onSettled: (_result, _error, _variables: Variables, _before, { client: queryClient }) =>
      refreshPeople(queryClient),
  });
}

export function createPersonMutationOptions(client: CapshugClient) {
  return personMutationOptions((input: CreatePerson) => client.createPerson(input));
}

export function updatePersonMutationOptions(client: CapshugClient) {
  return personMutationOptions(({ personId, changes }: UpdatePersonVariables) =>
    client.updatePerson(personId, changes),
  );
}

export function deletePersonMutationOptions(client: CapshugClient) {
  return personMutationOptions((personId: string) => client.deletePerson(personId));
}

export function useCreatePerson() {
  return useMutation(createPersonMutationOptions(useCapshugClient()));
}

export function useUpdatePerson() {
  return useMutation(updatePersonMutationOptions(useCapshugClient()));
}

export function useDeletePerson() {
  return useMutation(deletePersonMutationOptions(useCapshugClient()));
}
