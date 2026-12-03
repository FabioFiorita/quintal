import { createContext, createElement, useContext, type ReactNode } from "react";
import type { TastikClient } from "./client.ts";

const TastikClientContext = createContext<TastikClient | null>(null);

export function TastikClientProvider({
  client,
  children,
}: {
  client: TastikClient;
  children: ReactNode;
}) {
  return createElement(TastikClientContext.Provider, { value: client }, children);
}

export function useTastikClient() {
  const client = useContext(TastikClientContext);
  if (!client) throw new Error("Wrap Tastik hooks in a TastikClientProvider.");
  return client;
}

export function useNewId() {
  return useTastikClient().newId;
}
