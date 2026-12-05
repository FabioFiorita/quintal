import { tastikOnboarding } from "@tastik/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntegrations } from "../../integrations/provider.ts";

const onboardedKey = ["device", "onboarding", tastikOnboarding.id] as const;

export function useOnboardedOnDevice() {
  const { onboarding } = useIntegrations();
  return useQuery({
    queryKey: onboardedKey,
    queryFn: () => onboarding.finished(),
    networkMode: "always",
    staleTime: Infinity,
  });
}

export function useFinishOnboarding() {
  const { onboarding } = useIntegrations();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => onboarding.finish(),
    networkMode: "always",
    onSettled: () => queryClient.invalidateQueries({ queryKey: onboardedKey }),
  });
}
