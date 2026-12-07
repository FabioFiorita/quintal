import { hashKey, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import type { SavedJourney } from "../contracts/flow.ts";
import type { OnboardingOnDevice } from "./device.ts";

export function useSavedJourney(device: OnboardingOnDevice): SavedJourney | null | undefined {
  return useSyncExternalStore(device.subscribe, device.current, device.current);
}

export function forgetJourneyOnSignOut(
  queryClient: QueryClient,
  sessionKey: QueryKey,
  device: Pick<OnboardingOnDevice, "forget">,
) {
  const session = hashKey(sessionKey);
  let signedIn = queryClient.getQueryData(sessionKey) != null;
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type === "removed" || event.query.queryHash !== session) return;
    const wasSignedIn = signedIn;
    signedIn = event.query.state.data != null;
    if (wasSignedIn && !signedIn) void device.forget();
  });
}

export function useSignOuts(accountReady: boolean) {
  const [seen, setSeen] = useState({ accountReady, signOuts: 0 });
  if (seen.accountReady !== accountReady) {
    setSeen({ accountReady, signOuts: seen.signOuts + (accountReady ? 0 : 1) });
  }
  return seen.signOuts;
}
