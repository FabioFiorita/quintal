import { useSavedJourney } from "@quintal/onboarding/client";
import { useIntegrations } from "../../integrations/provider.ts";

export function useSavedOnboarding() {
  return useSavedJourney(useIntegrations().onboarding);
}
