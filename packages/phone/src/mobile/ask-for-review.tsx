import { useSavedChanges } from "@quintal/ui/mobile";
import { useSharedIntegrations } from "./integrations.tsx";

export function AskForReview({
  counts,
}: {
  counts: (mutationKey: Parameters<Parameters<typeof useSavedChanges>[0]>[0]) => boolean;
}) {
  const { reviewPrompt } = useSharedIntegrations();
  useSavedChanges((mutationKey) => {
    if (counts(mutationKey)) void reviewPrompt.recordAction();
  });
  return null;
}
