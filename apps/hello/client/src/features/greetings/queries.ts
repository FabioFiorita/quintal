import type { CreateGreeting } from "@hello/contracts";
import { mutationOptions, queryOptions } from "@tanstack/react-query";
import type { HelloClient } from "../../client.ts";

const greetingsKey = ["hello", "greetings"] as const;

export function greetingsQueryOptions(client: HelloClient) {
  return queryOptions({
    queryKey: greetingsKey,
    queryFn: ({ signal }) => client.listGreetings(signal),
  });
}

export function createGreetingMutationOptions(client: HelloClient) {
  return mutationOptions({
    mutationFn: (input: CreateGreeting) => client.createGreeting(input),
    onSuccess: async (_greeting, _input, _result, { client: queryClient }) =>
      queryClient.invalidateQueries({ queryKey: greetingsKey }),
  });
}
