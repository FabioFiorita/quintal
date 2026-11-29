import { useMutation, useQuery } from "@tanstack/react-query";
import { createContext, createElement, useContext, type ReactNode } from "react";
import type { HelloClient } from "./client.ts";
import { createGreetingMutationOptions, greetingsQueryOptions } from "./queries.ts";

const HelloClientContext = createContext<HelloClient | null>(null);

export function HelloClientProvider({
  client,
  children,
}: {
  client: HelloClient;
  children: ReactNode;
}) {
  return createElement(HelloClientContext.Provider, { value: client }, children);
}

function useHelloClient() {
  const client = useContext(HelloClientContext);
  if (!client) throw new Error("Wrap Hello hooks in a HelloClientProvider.");
  return client;
}

export function useGreetings() {
  return useQuery(greetingsQueryOptions(useHelloClient()));
}

export function useCreateGreeting() {
  return useMutation(createGreetingMutationOptions(useHelloClient()));
}
