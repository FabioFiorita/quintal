import { useQueryClient, type MutationKey, type MutationMeta } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";

export function useSavedChanges(
  onSaved: (
    mutationKey: MutationKey | undefined,
    saved: unknown,
    meta: MutationMeta | undefined,
  ) => void,
) {
  const queryClient = useQueryClient();
  const saved = useEffectEvent(onSaved);
  useEffect(
    () =>
      queryClient.getMutationCache().subscribe((event) => {
        if (event.type === "updated" && event.action.type === "success") {
          const { mutationKey, meta } = event.mutation.options;
          saved(mutationKey, event.action.data, meta);
        }
      }),
    [queryClient],
  );
}
