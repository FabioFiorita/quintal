import { useKeptOnDevice } from "@quintal/api/client";
import { useIntegrations } from "../../integrations/provider.ts";

export function useSavedOnboarding() {
  return useKeptOnDevice(useIntegrations().onboarding);
}
