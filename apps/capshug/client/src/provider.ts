import { createContext, createElement, useContext, type ReactNode } from "react";
import type { CapshugClient } from "./client.ts";

const CapshugClientContext = createContext<CapshugClient | null>(null);

export function CapshugClientProvider({
  client,
  children,
}: {
  client: CapshugClient;
  children: ReactNode;
}) {
  return createElement(CapshugClientContext.Provider, { value: client }, children);
}

export function useCapshugClient() {
  const client = useContext(CapshugClientContext);
  if (!client) throw new Error("Wrap Capshug hooks in a CapshugClientProvider.");
  return client;
}

export function useNewId() {
  return useCapshugClient().newId;
}
