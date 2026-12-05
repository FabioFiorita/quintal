import { isListWork } from "@tastik/client";
import { useIntegrations } from "../../integrations/provider.ts";
import { useSavedChanges } from "../../ui/index.ts";

export function AskForReview() {
  const { reviewPrompt } = useIntegrations();
  useSavedChanges((mutationKey) => {
    if (isListWork(mutationKey)) void reviewPrompt.recordAction();
  });
  return null;
}
