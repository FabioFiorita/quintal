import { useKeptOnDevice } from "@quintal/onboarding/client";
import { useIntegrations } from "../../integrations/provider.ts";

export function useSavedOnboarding() {
  return useKeptOnDevice(useIntegrations().onboarding);
}
