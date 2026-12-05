import { isDoseTaken } from "@capshug/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useSavedChanges } from "../../ui/index.ts";

export function AskForReview() {
  const { reviewPrompt } = useIntegrations();
  useSavedChanges((mutationKey) => {
    if (isDoseTaken(mutationKey)) void reviewPrompt.recordAction();
  });
  return null;
}
