import { createContext, createElement, useContext, type ReactNode } from "react";
import type { HelloClient } from "./client.ts";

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

export function useHelloClient() {
  const client = useContext(HelloClientContext);
  if (!client) throw new Error("Wrap Hello hooks in a HelloClientProvider.");
  return client;
}
