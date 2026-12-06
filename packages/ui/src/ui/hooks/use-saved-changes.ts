import { useQueryClient, type MutationKey } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";

export function useSavedChanges(
  onSaved: (mutationKey: MutationKey | undefined, saved: unknown) => void,
) {
  const queryClient = useQueryClient();
  const saved = useEffectEvent(onSaved);
  useEffect(
    () =>
      queryClient.getMutationCache().subscribe((event) => {
        if (event.type === "updated" && event.action.type === "success") {
          saved(event.mutation.options.mutationKey, event.action.data);
        }
      }),
    [queryClient],
  );
}
