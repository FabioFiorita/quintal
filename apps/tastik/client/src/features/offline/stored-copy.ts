import type { QueryClient } from "@tanstack/react-query";

const storedCopies = new WeakMap<QueryClient, () => void>();
const sessionChecks = new WeakMap<QueryClient, () => Promise<unknown>>();

export function rememberStoredCopy(queryClient: QueryClient, forget: () => void) {
  storedCopies.set(queryClient, forget);
}

export function forgetStoredCopy(queryClient: QueryClient) {
  storedCopies.get(queryClient)?.();
}

export function rememberSessionCheck(queryClient: QueryClient, check: () => Promise<unknown>) {
  sessionChecks.set(queryClient, check);
}

export function checkSession(queryClient: QueryClient) {
  return sessionChecks.get(queryClient)?.();
}
