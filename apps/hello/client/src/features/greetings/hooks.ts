import { useMutation, useQuery } from "@tanstack/react-query";
import { useHelloClient } from "../../provider.ts";
import { createGreetingMutationOptions, greetingsQueryOptions } from "./queries.ts";

export function useGreetings() {
  return useQuery(greetingsQueryOptions(useHelloClient()));
}

export function useCreateGreeting() {
  return useMutation(createGreetingMutationOptions(useHelloClient()));
}
