import { sessionSchema } from "@quintal/auth/contracts";
import { hashKey, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import type { KeptOnDevice } from "./device.ts";

export function useKeptOnDevice<Value>(device: KeptOnDevice<Value>): Value | null | undefined {
  return useSyncExternalStore(device.subscribe, device.current, device.current);
}

function neverConfirmed(session: unknown) {
  return sessionSchema.safeParse(session).data?.account.emailVerified === false;
}

export function forgetJourneyOnSignOut(
  queryClient: QueryClient,
  sessionKey: QueryKey,
  device: Pick<KeptOnDevice<unknown>, "forget">,
) {
  const session = hashKey(sessionKey);
  let current: unknown = queryClient.getQueryData(sessionKey) ?? null;
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type === "removed" || event.query.queryHash !== session) return;
    const ended = current;
    current = event.query.state.data ?? null;
    if (ended != null && current == null && !neverConfirmed(ended)) void device.forget();
  });
}

export function useSignOuts(accountReady: boolean) {
  const [seen, setSeen] = useState({ accountReady, signOuts: 0 });
  if (seen.accountReady !== accountReady) {
    setSeen({ accountReady, signOuts: seen.signOuts + (accountReady ? 0 : 1) });
  }
  return seen.signOuts;
}
