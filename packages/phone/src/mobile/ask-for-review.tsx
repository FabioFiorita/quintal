import { useSavedChanges } from "@quintal/ui/mobile";
import type { MutationKey } from "@tanstack/react-query";
import { useSharedIntegrations } from "./integrations.tsx";

export function AskForReview({
  counts,
}: {
  counts: (mutationKey: MutationKey | undefined) => boolean;
}) {
  const { reviewPrompt } = useSharedIntegrations();
  useSavedChanges((mutationKey) => {
    if (counts(mutationKey)) void reviewPrompt.recordAction();
  });
  return null;
}
