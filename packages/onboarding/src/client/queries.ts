import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import type { SavedJourney } from "../contracts/flow.ts";
import type { OnboardingOnDevice } from "./device.ts";

export function savedJourneyQueryOptions(device: OnboardingOnDevice) {
  return queryOptions({
    queryKey: ["device", "onboarding", device.flow] as const,
    queryFn: () => device.saved(),
    networkMode: "always",
    staleTime: Infinity,
  });
}

export function useSavedJourney(device: OnboardingOnDevice) {
  return useQuery(savedJourneyQueryOptions(device));
}

/** Keeps the journey on the device and in the query cache, so screens that route on it agree at once. */
export function useSaveJourney(device: OnboardingOnDevice) {
  const queryClient = useQueryClient();
  return (journey: SavedJourney | null) => {
    queryClient.setQueryData(savedJourneyQueryOptions(device).queryKey, journey);
    void (journey === null ? device.forget() : device.save(journey));
  };
}

/**
 * Forgets the journey when this device goes from signed in to signed out, so the next person
 * starts on the welcome screen with nothing of the last one's answers.
 */
export function useForgetJourneyOnSignOut(device: OnboardingOnDevice, signedIn: boolean) {
  const save = useSaveJourney(device);
  const wasSignedIn = useRef(signedIn);
  useEffect(() => {
    if (wasSignedIn.current && !signedIn) save(null);
    wasSignedIn.current = signedIn;
  }, [signedIn]);
}
